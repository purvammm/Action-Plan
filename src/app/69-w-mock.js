/* The timed mock design round (BRIEF A8 #10, ARCHITECTURE §8.2): the `mock` widget and SD.mock.

   Stages: setup (an unseen prompt from SD.C.prompts, or the built-in samples of 69a-w-mock-samples.js while the bank
   is empty; another prompt on request; the format) → run (a phased clock with a gentle prompt at each phase change,
   pause and resume, one seeded interruption during the design or the deep dives, the prompt, the canvas with its
   phase notes) → score (the eight A10 dimensions, 1–4 each, with the SDE-1, SDE-2 and senior descriptors and the
   prompt's "2" and "4" examples; the level each score suggests) → result (the verdict for each level, then the SDE-2
   and senior model answers next to the learner's drawing).

   Storage: the round in progress is mockActive ({ by: "widget", … }, so a reload resumes it); a finished round is
   appended to mocks as { id, prompt, format, startedAt, finishedAt, phase, elapsed (seconds), interruption, scores,
   level, suggested, canvas, notes }. The drawing and the phase notes live in canvases["mock-<roundId>"].
   The clock is SD.canvas.clock: tests move it forward with SD.canvas.clock.advance(ms). */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const MIN = 60000;
  const clock = () => SD.canvas.clock;
  const isoNow = () => new Date(clock().now()).toISOString();
  const data = () => (SD.store && SD.store.data) || {};
  const C = () => SD.C || {};

  // ------------------------------------------------------------------ phases and formats
  /** Phase kinds: the note fields of the canvas they light up and the gentle prompt shown when the phase starts. */
  const PHASES = {
    req: { title: 'Requirements', short: 'Requirements', notes: ['req'], prompt: 'Start with the requirements: users, features, non-goals and targets with numbers.' },
    est: { title: 'Estimates', short: 'Estimates', notes: ['est'], prompt: 'Move on to estimates: what number drives the design?' },
    api: { title: 'API and data model', short: 'API and data', notes: ['api', 'data'], prompt: 'Now the API and the data model: which reads and writes must be fast, and what are the keys?' },
    hld: { title: 'High-level design', short: 'Design', notes: [], prompt: 'Draw the high-level design: the components, sync and async on purpose. Then trace one request.' },
    deep: { title: 'Deep dives', short: 'Deep dives', notes: ['deep'], prompt: 'Go deep on the hardest part: the mechanism, the numbers and the option you rejected.' },
    fail: { title: 'Failure modes, multi-region and cost', short: 'Failures, regions, cost', notes: ['fail', 'region'], prompt: 'What fails first, and what do users see? Then where the data lives, the RPO and RTO, and the monthly bill.' },
    deep2: { title: 'Second deep dive', short: 'Deep dive 2', notes: ['deep2'], prompt: 'The interviewer picks your second deep dive: {topic}.' },
    wrap: { title: 'Wrap-up', short: 'Wrap-up', notes: ['wrap'], prompt: 'Wrap up: one minute on the design, its main trade-off and what you would build next.' },
  };
  /** BRIEF A10 formats (used when SD.C.interview.formats has no HLD formats). [key, minutes, title?] */
  const BUILT_IN = [
    { id: 'hld-sde2', level: 'SDE-2', title: 'HLD round (SDE-2)', phases: [['req', 5], ['est', 5], ['api', 8], ['hld', 12], ['deep', 12], ['wrap', 3]] },
    { id: 'hld-senior', level: 'senior', title: 'HLD round (senior)', phases: [['req', 5], ['est', 5], ['api', 8], ['hld', 12], ['deep', 12, 'Deep dive'], ['fail', 8], ['deep2', 7], ['wrap', 3]] },
  ];
  const INTERRUPTIONS = [
    { id: 'x10', text: 'Traffic is 10 times higher than you planned for.', ask: 'Which component breaks first, and what do you change?' },
    { id: 'cache', text: 'The cache cluster just failed.', ask: 'What do users see, what protects the database, and how does the cache warm up again?' },
    { id: 'eu', text: 'Legal says EU users’ data must stay in the EU.', ask: 'Which data moves, how do Lena’s requests in Amsterdam reach it, and what stays global?' },
    { id: 'db', text: 'The database primary is down.', ask: 'What fails, how fast do you fail over, and what could be lost?' },
    { id: 'celeb', text: 'A celebrity with 50 million followers just joined.', ask: 'Where is the new hot spot, and how do you spread it?' },
  ];
  const DEEP2 = ['the hottest read path', 'the write path at 10 times the traffic', 'the data model under a new access pattern', 'what happens during a regional failover', 'the most expensive component and how to cut its cost'];

  const levelIdx = (l) => (/senior/i.test(String(l)) ? 2 : /sde-?1/i.test(String(l)) ? 0 : 1);
  const LEVEL_KEYS = ['SDE-1', 'SDE-2', 'senior'];
  const LEVEL_NAMES = ['SDE-1', 'SDE-2', 'Senior'];
  const normLevel = (l) => LEVEL_KEYS[levelIdx(l)];

  /** Which phase kind a content phase name is ("Deep dive 2", "API and data model", …). */
  function keyOf(name, used) {
    const s = String(name || '').toLowerCase();
    if (/second|2nd|another deep|deep dive 2/.test(s)) return 'deep2';
    if (/deep/.test(s)) return used.has('deep') ? 'deep2' : 'deep';
    if (/requirement|scope|clarif/.test(s)) return 'req';
    if (/estimat|number|capacity/.test(s)) return 'est';
    if (/api|data/.test(s)) return 'api';
    if (/fail|region|cost|reliab|disaster/.test(s)) return 'fail';
    if (/wrap|summar|close/.test(s)) return 'wrap';
    if (/design|architect|component/.test(s)) return 'hld';
    return null;
  }
  const fmtKind = (f) => {
    const s = `${f.id || ''} ${f.title || ''} ${f.name || ''}`.toLowerCase();
    if (/lld|low-level|machine|coding|behav|lightning|star\b/.test(s)) return null;
    if (/senior/.test(s)) return 'hld-senior';
    if (/hld|high-level|system design|sde-?2/.test(s)) return 'hld-sde2';
    return null;
  };
  /** A format with its phases resolved: { id, contentId, level, title, minutes, phases: [{ key, title, short, minutes, notes, prompt }] } */
  function build(b, c) {
    let phases = b.phases.map(([key, minutes, title]) => Object.assign({}, PHASES[key], { key, minutes, title: title || PHASES[key].title }));
    if (c && Array.isArray(c.phases) && c.phases.length >= 2) {
      const used = new Set();
      phases = c.phases.filter((p) => p && Number(p.minutes) > 0).map((p, i) => {
        const name = String(p.name || p.title || `Phase ${i + 1}`);
        const key = keyOf(name, used) || `p${i + 1}`;
        used.add(key);
        const base = PHASES[key] || { notes: [], prompt: `Move on to ${name.toLowerCase()}.` };
        return { key, title: name, short: name.length > 18 && base.short ? base.short : name, minutes: Number(p.minutes), notes: base.notes || [], prompt: String(p.prompt || p.say || base.prompt) };
      });
    }
    const minutes = phases.reduce((s, p) => s + p.minutes, 0);
    return { id: b.id, contentId: c && c.id ? String(c.id) : null, level: normLevel((c && c.level) || b.level), title: String((c && c.title) || b.title), minutes, phases };
  }
  function formats() {
    const content = (((C().interview || {}).formats) || []).filter((f) => f && typeof f === 'object');
    return BUILT_IN.map((b) => build(b, content.find((f) => f.id === b.id) || content.find((f) => fmtKind(f) === b.id) || null));
  }
  /** The format for an id (built-in or content id); anything else falls back by name (senior or not). */
  function format(id) {
    const all = formats();
    const s = String(id || '');
    return all.find((f) => f.id === s || f.contentId === s) || (/senior/i.test(s) ? all[1] : all[0]);
  }

  // ------------------------------------------------------------------ prompts
  const bank = () => (Array.isArray(C().prompts) ? C().prompts : []).filter((p) => p && p.id && p.prompt && !(Array.isArray(p.tags) && p.tags.includes('lld')));
  const samples = () => (Array.isArray(SD.mock.samples) ? SD.mock.samples : []);
  /** The prompts a round draws from: the bank, or the built-in samples while the bank is empty. */
  const prompts = () => { const b = bank(); return b.length ? b : samples(); };
  const promptById = (id) => (Array.isArray(C().prompts) ? C().prompts : []).find((p) => p && p.id === id) || samples().find((p) => p.id === id) || null;
  /** Prompt ids in the order "Another prompt" walks them: unseen ones first (seeded shuffle), then those already done. */
  function promptOrder(seed) {
    const done = new Set((data().mocks || []).map((m) => m && m.prompt).filter(Boolean));
    const list = U.shuffle(prompts().map((p) => p.id), U.rng(`mock-prompts:${seed}`));
    return list.filter((x) => !done.has(x)).concat(list.filter((x) => done.has(x)));
  }

  // ------------------------------------------------------------------ rubric (BRIEF A10)
  const DIMS = [
    { key: 'requirements', label: 'Requirements and scope', sde1: 'Core features, with prompting', sde2: 'Drives scope; numeric non-functional targets', senior: 'Scope from business impact; hidden constraints' },
    { key: 'estimation', label: 'Estimation', sde1: 'Rough numbers, with help', sde2: 'Quick numbers that change decisions', senior: 'Numbers, including cost, rule options in or out' },
    { key: 'api', label: 'API and data model', sde1: 'A workable API and schema', sde2: 'Keys and indexes from access patterns', senior: 'Evolution, tenancy and data lifecycle' },
    { key: 'hld', label: 'High-level design', sde1: 'A working main flow', sde2: 'Clear components; sync and async on purpose', senior: 'Right-sized; no needless complexity' },
    { key: 'deepdives', label: 'Deep dives', sde1: 'One area, with guidance', sde2: 'Two areas unprompted, with mechanisms', senior: 'The hardest area, alternatives quantified' },
    { key: 'tradeoffs', label: 'Trade-offs', sde1: 'Names one alternative', sde2: 'Compares options on stated criteria', senior: 'Ties trade-offs to SLOs, cost and risk' },
    { key: 'reliability', label: 'Reliability and operations', sde1: 'Mentions replication', sde2: 'Failures, retries, idempotency, monitoring', senior: 'Degradation, DR with RPO and RTO, safe rollout' },
    { key: 'communication', label: 'Communication', sde1: 'Follows the interviewer', sde2: 'Drives and checks in', senior: 'Leads, absorbs interruptions, summarises' },
  ];
  /** The eight dimensions (content labels through SD.learn.dims when the Learn screens are in the build). */
  function dims() {
    let list = null;
    try { list = SD.learn && typeof SD.learn.dims === 'function' ? SD.learn.dims('hld') : null; } catch (e) { list = null; }
    if (!Array.isArray(list) || !list.length) return DIMS.map((d) => Object.assign({}, d));
    return list.filter((d) => d && d.key).map((d) => Object.assign({}, DIMS.find((x) => x.key === d.key) || {}, d));
  }
  /** What one score says against the round's level: 3 is that level's bar, 4 the next one up, 2 the one below. */
  function scoreMeans(score, level) {
    const i = levelIdx(level) + (Number(score) - 3);
    if (!(Number(score) >= 1)) return '';
    if (i > 2) return 'Above the senior bar';
    if (i < 0) return 'Below the SDE-1 bar';
    return `At the ${LEVEL_NAMES[i]} bar`;
  }
  /** Verdict for scores against `level` (the round's bar) and, shifting every score one step per level, for the
      other levels: { n, total, complete, mean, min, hire, level, ladder: [{ level, name, mean, min, hire, own }], suggested } */
  function verdict(scores, level, list) {
    const ds = list || dims();
    const vals = ds.map((d) => Number(scores && scores[d.key])).filter((v) => v >= 1 && v <= 4);
    const complete = vals.length === ds.length && ds.length > 0;
    const t = levelIdx(level);
    const ladder = [0, 1, 2].map((i) => {
      const sh = vals.map((v) => U.clamp(v + (t - i), 1, 4));
      const mean = sh.length ? U.sum(sh) / sh.length : null;
      const min = sh.length ? Math.min(...sh) : null;
      return { level: LEVEL_KEYS[i], name: LEVEL_NAMES[i], mean, min, hire: complete && mean >= 3 && min > 1, own: i === t };
    });
    const own = ladder[t];
    const best = complete ? ladder.slice().reverse().find((x) => x.hire) : null;
    return { n: vals.length, total: ds.length, complete, mean: own.mean, min: own.min, hire: own.hire, level: LEVEL_KEYS[t], name: LEVEL_NAMES[t], ladder, suggested: best ? best.level : null };
  }

  // ------------------------------------------------------------------ timing helpers
  const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const spoken = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const m = Math.floor(s / 60); return m ? `${U.plural(m, 'minute')}${s % 60 ? ` ${U.plural(s % 60, 'second')}` : ''}` : U.plural(s, 'second'); };
  /** Cumulative phase ends in ms and the interruption window: { ends, total, lo, hi, first, last } */
  function plan(fmt) {
    const ends = [];
    let acc = 0;
    for (const p of fmt.phases) { acc += p.minutes * MIN; ends.push(acc); }
    const idx = fmt.phases.map((p, i) => (p.key === 'hld' || p.key === 'deep' ? i : -1)).filter((i) => i >= 0);
    let first = idx.length ? idx[0] : Math.floor(fmt.phases.length / 2);
    let last = idx.length ? idx[idx.length - 1] : first;
    if (last < first) last = first;
    const start = first ? ends[first - 1] : 0;
    const lo = start + Math.min(2 * MIN, (ends[first] - start) / 4);
    const hi = Math.max(lo, ends[last] - Math.min(2 * MIN, (ends[last] - (last ? ends[last - 1] : 0)) / 4));
    return { ends, total: acc, lo, hi, first, last };
  }
  function seedRound(R, fmt) {
    const rand = U.rng(`mock:${R.id}`);
    const pl = plan(fmt);
    R.interruption = { k: Math.floor(rand() * INTERRUPTIONS.length), at: Math.round((pl.lo + rand() * (pl.hi - pl.lo)) / 1000), shown: 0 };
    R.d2 = Math.floor(rand() * 997);
  }
  const deep2Topic = (R, p) => { const list = (p && Array.isArray(p['x-deep2']) && p['x-deep2'].length ? p['x-deep2'] : DEEP2); return list[R.d2 % list.length]; };
  const noteKeys = (fmt) => {
    const want = new Set(['req', 'est', 'api', 'data', 'deep', 'wrap']);
    for (const p of fmt.phases) for (const k of p.notes || []) want.add(k);
    return want;
  };

  // ------------------------------------------------------------------ stored round
  const active = () => { const a = data().mockActive; return a && typeof a === 'object' && a.by === 'widget' && a.id ? a : null; };
  /** Drops the round in progress (its drawing stays in canvases). */
  function discard() {
    if (!active() || !SD.store) return false;
    SD.store.update((d) => { d.mockActive = null; }, { mock: 'discard' });
    return true;
  }

  // ================================================================== the widget
  function mount(el, config, ctx) {
    const cfg = config || {};
    const uid = U.uid('mk');
    const offs = [];
    let destroyed = false;
    let R = null;            // the round: mockActive's fields, with base (ms) instead of elapsed (s)
    let F = null;            // its format
    let PL = null;           // plan(F)
    let runFrom = 0;
    let editor = null;
    let tickT = null;
    let lastSave = 0;
    let result = null;       // { entry, v } after the scores are saved
    let notice = '';
    let setup = null;        // { format, prompt, order, i } before the round starts
    const fixedFormat = !!cfg.format;

    el.innerHTML = String(html`<div class="mk" id="${uid}" data-testid="mock" data-stage="setup"><div class="mk-body"></div>
      <div class="visually-hidden" aria-live="polite" aria-atomic="true" data-testid="mk-live" data-mk-live></div></div>`);
    const box = el.querySelector('.mk');
    const body = box.querySelector('.mk-body');
    const live = box.querySelector('[data-mk-live]');
    let sayT = 0;
    const announce = (t) => { clearTimeout(sayT); live.textContent = ''; sayT = setTimeout(() => { live.textContent = t; }, 60); };
    const q = (s) => box.querySelector(s);
    const setText = (node, t) => { if (node && node.textContent !== t) node.textContent = t; };

    // ---------------------------------------------------------------- state
    const elapsed = () => (R ? R.base + (R.running ? Math.max(0, clock().now() - runFrom) : 0) : 0);
    function phaseAt(e) {
      let i = 0;
      while (i < F.phases.length - 1 && e >= PL.ends[i]) i++;
      i = Math.max(i, Math.min(R.phase || 0, F.phases.length - 1));
      return { i, p: F.phases[i], left: PL.ends[i] - e };
    }
    function stored() {
      return {
        v: 1, by: 'widget', id: R.id, format: R.format, level: R.level, prompt: R.prompt, canvas: R.canvas, stage: R.stage,
        startedAt: R.startedAt, finishedAt: R.finishedAt || null, elapsed: Math.round(elapsed() / 100) / 10, running: !!R.running,
        at: clock().now(), phase: R.phase || 0, shown: R.shown, up: R.up ? 1 : 0,
        interruption: Object.assign({}, R.interruption), d2: R.d2, notes: Object.assign({}, R.notes), scores: Object.assign({}, R.scores),
      };
    }
    function save() {
      if (!SD.store || !R || destroyed || result) return;
      lastSave = clock().now();
      const s = stored();
      SD.store.update((d) => { d.mockActive = s; }, { mock: 'active' });
    }
    const saveSoon = U.debounce(save, 600);
    function fromStored(a) {
      F = format(a.format);
      PL = plan(F);
      R = {
        id: String(a.id), format: String(a.format || F.contentId || F.id), level: normLevel(a.level || F.level), prompt: String(a.prompt || ''), canvas: String(a.canvas || `mock-${a.id}`),
        stage: a.stage === 'score' ? 'score' : 'run', startedAt: a.startedAt || isoNow(), finishedAt: a.finishedAt || null,
        base: Math.max(0, Number(a.elapsed) || 0) * 1000, running: false, phase: Number(a.phase) || 0, shown: Number.isFinite(Number(a.shown)) ? Number(a.shown) : -1, up: !!a.up,
        interruption: a.interruption && typeof a.interruption === 'object' ? { k: U.clamp(Number(a.interruption.k) || 0, 0, INTERRUPTIONS.length - 1), at: Number(a.interruption.at) || Math.round(PL.lo / 1000), shown: Number(a.interruption.shown) || 0 } : null,
        d2: Number(a.d2) || 0, notes: a.notes && typeof a.notes === 'object' ? Object.assign({}, a.notes) : {}, scores: a.scores && typeof a.scores === 'object' ? Object.assign({}, a.scores) : {},
      };
      if (!R.interruption) seedRound(R, F);
      if (R.stage === 'run' && a.running) {
        // A reload while running: carry on, counting the time away when it was short (it is an interview clock).
        const gap = clock().now() - Number(a.at || 0);
        if (gap <= 5 * MIN) {
          if (gap > 0) R.base += gap;
          R.running = true;
          runFrom = clock().now();
          notice = 'The round continues where you left it: the clock kept running during the reload.';
        } else {
          notice = `The round was paused while you were away, at ${mmss(R.base)}. Press Resume when you are ready.`;
        }
      }
    }
    function newSetup(o) {
      o = o || {};
      const seed = cfg.seed ? String(cfg.seed) : clock().now().toString(36);
      const order = promptOrder(seed);
      const want = o.prompt || cfg.prompt;
      const start = want && promptById(want) ? want : order[0] || null;
      setup = { format: o.format || (cfg.format ? format(cfg.format) : format('hld-sde2')), level: cfg.level ? normLevel(cfg.level) : null, prompt: start, order, i: Math.max(0, order.indexOf(start)) };
    }

    // ---------------------------------------------------------------- shared bits
    const btn = (o) => SD.ui.button(Object.assign({ size: 'sm', kind: 'secondary' }, o, { attrs: Object.assign({ 'data-mk': o.act }, o.attrs || {}), act: null }));
    const levelName = (l) => LEVEL_NAMES[levelIdx(l)];
    function promptBlock(p, o) {
      o = o || {};
      if (!p) return html`<p class="muted">No prompt in this build.</p>`;
      return html`<div class="mk-pr">
        <div class="mk-pr-head"><p class="mk-pr-title" data-testid="mk-prompt-title">${p.title}</p>${p.sample ? SD.ui.badge('Sample prompt', 'outline', { icon: 'info', title: 'Built into the mock round while the prompt bank is empty' }) : ''}</div>
        <div class="prose mk-prose">${raw(p.prompt || '')}</div>
        ${p.focus && o.focus !== false ? html`<p class="mk-focus"><strong>Focus:</strong> ${raw(p.focus)}</p>` : ''}</div>`;
    }

    // ---------------------------------------------------------------- stage: setup
    function renderSetup() {
      stopTick();
      box.dataset.stage = 'setup';
      const fmt = setup.format;
      const p = promptById(setup.prompt);
      const all = prompts();
      const usingSamples = !bank().length;
      const done = new Set((data().mocks || []).map((m) => m && m.prompt));
      const lvl = setup.level || fmt.level;
      body.innerHTML = String(html`<div class="mk-setup">
        ${notice ? html`<p class="mk-notice" role="status">${icon('info', { size: 16 })}<span>${notice}</span></p>` : ''}
        <div class="mk-setup-grid">
          <section class="mk-card mk-setup-prompt" aria-labelledby="${uid}-ph">
            <div class="mk-card-head"><h2 class="mk-h" id="${uid}-ph">Your prompt</h2>
              <div class="mk-head-acts">${all.length > 1 ? btn({ label: 'Another prompt', icon: 'reset', act: 'another', kind: 'ghost', testid: 'mk-another' }) : ''}</div></div>
            ${promptBlock(p)}
            ${all.length > 1 ? html`<details class="mk-pick"><summary>${icon('list', { size: 16 })}<span>Choose from all ${all.length} prompts</span></summary>
              <label class="visually-hidden" for="${uid}-sel">Prompt</label>
              <select class="select" id="${uid}-sel" data-mk-in="prompt" data-testid="mk-prompt-select">${all.map((x) => html`<option value="${x.id}"${raw(x.id === setup.prompt ? ' selected' : '')}>${x.title}${done.has(x.id) ? ' (done before)' : ''}</option>`)}</select></details>` : ''}
            ${usingSamples ? html`<p class="mk-fine">${icon('info', { size: 14 })}<span>The prompt bank is not in this build yet, so rounds use three built-in sample prompts.</span></p>` : ''}
          </section>
          <section class="mk-card mk-setup-plan" aria-labelledby="${uid}-fh">
            <h2 class="mk-h" id="${uid}-fh">${fixedFormat ? fmt.title : 'Format'}</h2>
            ${fixedFormat ? '' : SD.ui.segmented({ name: `${uid}-fmt`, label: 'Format', options: formats().map((f) => ({ value: f.id, label: `${f.level === 'senior' ? 'Senior' : f.level} · ${f.minutes} min` })), value: fmt.id, testid: 'mk-format' })}
            <ol class="mk-plan" role="list" data-testid="mk-plan">${fmt.phases.map((ph) => html`<li><span class="mk-plan-name">${ph.title}</span><span class="mk-plan-min nums">${ph.minutes} min</span></li>`)}<li class="mk-plan-total"><span>Total</span><span class="nums">${fmt.minutes} min</span></li></ol>
            <ul class="mk-rules" role="list">
              <li>${icon('timer', { size: 16 })}<span>The clock moves you through the phases. Finish a phase early with <strong>Next</strong>; the time you save carries over.</span></li>
              <li>${icon('alert', { size: 16 })}<span>One interruption arrives during the design or the deep dives. Say how the design changes, then carry on.</span></li>
              <li>${icon('star', { size: 16 })}<span>Afterwards you score yourself on the eight interview dimensions against the ${levelName(lvl)} bar, then read the model answers.</span></li>
            </ul>
            <div class="mk-start">${SD.ui.button({ label: `Start the ${fmt.minutes}-minute round`, icon: 'play', kind: 'primary', attrs: { 'data-mk': 'start' }, testid: 'mk-start', disabled: !p })}</div>
            <p class="mk-fine">Your drawing and notes save as you go, and a reload carries on from the same moment. Everything works offline.</p>
          </section>
        </div></div>`);
      SD.embeds.hydrate(body);
    }

    // ---------------------------------------------------------------- stage: run
    function renderRun() {
      box.dataset.stage = 'run';
      const p = promptById(R.prompt);
      const int = INTERRUPTIONS[R.interruption.k];
      body.innerHTML = String(html`<div class="mk-run">
        <section class="mk-clock" aria-label="Round clock" data-testid="mk-clock">
          <div class="mk-clock-row">
            <div class="mk-now"><p class="mk-now-n" data-mk-n></p><p class="mk-now-t" data-testid="mk-phase" data-mk-t></p></div>
            <div class="mk-times">
              <p class="mk-left"><span class="mk-left-v nums" role="timer" aria-live="off" data-testid="mk-phase-left" data-mk-left></span><span class="mk-left-l">left in this phase</span></p>
              <p class="mk-total nums" data-testid="mk-total-left" data-mk-total></p>
            </div>
            <div class="mk-ctrl">
              ${btn({ label: 'Pause', icon: 'pause', act: 'pause', testid: 'mk-pause' })}
              ${btn({ label: 'Next', icon: 'arrow-right', act: 'next', kind: 'ghost', testid: 'mk-next' })}
              ${btn({ label: 'Finish and score', icon: 'check', act: 'finish', kind: 'secondary', testid: 'mk-finish' })}
            </div>
          </div>
          <ol class="mk-strip" role="list" aria-label="Phases">${F.phases.map((ph, i) => html`<li class="mk-seg" data-i="${i}" style="flex-grow:${ph.minutes}" title="${ph.title}: ${ph.minutes} min"><span class="mk-seg-bar"><span class="mk-seg-fill"></span></span><span class="mk-seg-name">${ph.short || ph.title}</span><span class="visually-hidden">, ${ph.minutes} minutes</span></li>`)}</ol>
          <p class="mk-say" data-testid="mk-say" data-mk-say></p>
        </section>
        ${notice ? html`<p class="mk-notice" role="status" data-testid="mk-notice">${icon('info', { size: 16 })}<span>${notice}</span></p>` : ''}
        <details class="mk-card mk-prompt" data-testid="mk-prompt" open><summary class="mk-prompt-sum">${icon('pen', { size: 16 })}<span>The prompt</span>${icon('chevron-down', { size: 16, cls: 'mk-chev' })}</summary>${promptBlock(p)}</details>
        <section class="mk-int" data-testid="mk-int" aria-labelledby="${uid}-ih"${raw(R.interruption.shown ? '' : ' hidden')}>
          <p class="mk-int-head" id="${uid}-ih">${icon('alert', { size: 18 })}<span>Interruption</span><span class="mk-int-at nums" data-mk-int-at></span></p>
          <p class="mk-int-text"><strong>${int.text}</strong> ${int.ask}</p>
          <label class="mk-int-label" for="${uid}-int">How does your design change?</label>
          <textarea class="textarea" id="${uid}-int" rows="3" maxlength="2000" data-mk-in="int" data-testid="mk-int-notes" placeholder="Say it out loud first, then note the change: which component, what you add or remove, and what it costs.">${R.notes.int || ''}</textarea>
        </section>
        <div class="mk-canvas" data-mk-canvas></div>
        <p class="mk-foot">${btn({ label: 'Discard this round', icon: 'trash', act: 'discard', kind: 'ghost', testid: 'mk-discard' })}</p>
      </div>`);
      SD.embeds.hydrate(body.querySelector('.mk-prompt'));
      mountCanvas();
      if (R.interruption.shown) setText(q('[data-mk-int-at]'), `at ${mmss(R.interruption.shown * 1000)}`);
      const e = elapsed();
      const cur = phaseAt(e);
      if (R.shown < 0) R.shown = -1;
      say(R.shown >= cur.i ? phasePrompt(cur.i) : '', false);
      paint();
      startTick();
    }
    function mountCanvas() {
      const host = q('[data-mk-canvas]');
      if (!host) return;
      if (editor) { try { editor.destroy(); } catch (e) { console.error(e); } editor = null; }
      const p = promptById(R.prompt) || {};
      const keys = noteKeys(F);
      try {
        editor = SD.canvas.createEditor(host, {
          id: R.canvas, mode: 'mock', ctx: { lessonId: (ctx && ctx.lessonId) || null },
          task: { title: p.title || 'Mock round', prompt: p.prompt || '', checklist: p.checklist || [] },
          noteFields: SD.canvas.NOTE_FIELDS.filter((f) => keys.has(f.key)),
        });
      } catch (e) {
        console.error(e);
        host.innerHTML = String(html`<p class="mk-notice">${icon('alert', { size: 16 })}<span>The canvas could not start: ${String(e.message || e)}</span></p>`);
        return;
      }
      const x = editor.extra && editor.extra();
      if (x) {
        x.innerHTML = String(html`<span class="mk-mini" data-testid="mk-mini"><span class="mk-mini-t" data-mk-mini-t></span><span class="mk-mini-v nums" data-mk-mini-v></span>
          <button type="button" class="btn btn-ghost btn-sm btn-icon" data-mk-mini="pause" aria-label="Pause the round" title="Pause the round">${icon('pause', { size: 16 })}</button></span>`);
        x.addEventListener('click', onMini);
      }
    }
    const onMini = (e) => { if (e.target.closest('[data-mk-mini="pause"]')) togglePause(); };
    function phasePrompt(i) {
      const ph = F.phases[i];
      if (!ph) return '';
      return String(ph.prompt || '').replace('{topic}', deep2Topic(R, promptById(R.prompt)));
    }
    function say(text, speak) {
      const s = q('[data-mk-say]');
      if (s) { s.textContent = text || ''; s.hidden = !text; }
      if (speak !== false && text) announce(text);
    }
    function flash() {
      const c = q('.mk-clock');
      if (!c || (SD.ui.reducedMotion && SD.ui.reducedMotion())) return;
      c.classList.remove('is-flash');
      void c.offsetWidth;
      c.classList.add('is-flash');
    }
    /** Interruption due: inside the design and deep-dive window at its seeded time, in the last minute of that window,
        or as soon as the learner moves past the window early. */
    function interruptDue(e, cur) {
      if (R.interruption.shown) return false;
      if (cur.i > PL.last) return true;
      if (cur.i < PL.first) return false;
      return e >= R.interruption.at * 1000 || (cur.i === PL.last && cur.left <= MIN);
    }
    function showInterruption(e) {
      R.interruption.shown = Math.max(1, Math.round(e / 1000));
      const s = q('[data-testid="mk-int"]');
      if (s) s.hidden = false;
      setText(q('[data-mk-int-at]'), `at ${mmss(R.interruption.shown * 1000)}`);
      const int = INTERRUPTIONS[R.interruption.k];
      announce(`Interruption: ${int.text} ${int.ask}`);
      SD.ui.toast(`Interruption: ${int.text}`, 'warn', { timeout: 7000 });
      flash();
    }
    function paint() {
      if (!R || R.stage !== 'run' || destroyed) return;
      const e = elapsed();
      const cur = phaseAt(e);
      let dirty = false;
      if (cur.i > R.shown) {
        R.shown = cur.i;
        dirty = true;
        say(phasePrompt(cur.i));
        if (editor && editor.setPhase) editor.setPhase(cur.p.notes || []);
        if (cur.i > 0) flash();
      }
      if (interruptDue(e, cur)) { showInterruption(e); dirty = true; }
      if (!R.up && e >= PL.total) {
        R.up = true;
        dirty = true;
        say('Time is up. Finish your sentence, then score the round.');
        flash();
      }
      box.dataset.running = R.running ? '1' : '0';
      box.dataset.over = R.up ? '1' : '0';
      box.dataset.phase = cur.p.key;
      setText(q('[data-mk-n]'), `Phase ${cur.i + 1} of ${F.phases.length}${R.running ? '' : ' · paused'}`);
      setText(q('[data-mk-t]'), cur.p.title);
      const left = cur.i === F.phases.length - 1 ? PL.total - e : cur.left;
      const lv = q('[data-mk-left]');
      setText(lv, left >= 0 ? mmss(left) : `+${mmss(-left)}`);
      if (lv) lv.setAttribute('aria-label', left >= 0 ? `${spoken(left)} left in ${cur.p.title}` : `${spoken(-left)} over time`);
      const tl = PL.total - e;
      setText(q('[data-mk-total]'), tl >= 0 ? `${mmss(tl)} left of ${F.minutes} min` : `${mmss(-tl)} over ${F.minutes} min`);
      box.querySelectorAll('.mk-seg').forEach((li, i) => {
        const len = PL.ends[i] - (i ? PL.ends[i - 1] : 0);
        const fill = i < cur.i ? 1 : i > cur.i ? 0 : U.clamp(1 - cur.left / len, 0, 1);
        li.classList.toggle('is-now', i === cur.i);
        li.classList.toggle('is-done', i < cur.i);
        if (i === cur.i) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
        const f = li.querySelector('.mk-seg-fill');
        if (f) f.style.width = `${Math.round(fill * 1000) / 10}%`;
      });
      const pb = q('[data-mk="pause"]');
      if (pb) {
        const want = R.running ? 'Pause' : 'Resume';
        const lab = pb.querySelector('.btn-label');
        if (lab && lab.textContent !== want) {
          lab.textContent = want;
          const ic = pb.querySelector('svg');
          if (ic) ic.outerHTML = String(icon(R.running ? 'pause' : 'play', { size: 18 }));
          pb.setAttribute('aria-pressed', R.running ? 'false' : 'true');
        }
      }
      const nb = q('[data-mk="next"]');
      if (nb) {
        const last = cur.i >= F.phases.length - 1;
        nb.hidden = last;
        const nx = F.phases[cur.i + 1];
        const lab = nb.querySelector('.btn-label');
        if (nx && lab) setText(lab, `Next: ${nx.short || nx.title}`);
      }
      const fb = q('[data-mk="finish"]');
      if (fb) { fb.classList.toggle('btn-primary', !!R.up); fb.classList.toggle('btn-secondary', !R.up); }
      // The compact clock in the canvas toolbar (visible in full screen).
      setText(q('[data-mk-mini-t]') || (editor && editor.el.querySelector('[data-mk-mini-t]')), cur.p.short || cur.p.title);
      const mv = editor && editor.el.querySelector('[data-mk-mini-v]');
      setText(mv, left >= 0 ? mmss(left) : `+${mmss(-left)}`);
      const mp = editor && editor.el.querySelector('[data-mk-mini="pause"]');
      if (mp && mp.dataset.state !== String(R.running)) {
        mp.dataset.state = String(R.running);
        mp.innerHTML = String(icon(R.running ? 'pause' : 'play', { size: 16 }));
        mp.setAttribute('aria-label', R.running ? 'Pause the round' : 'Resume the round');
        mp.title = R.running ? 'Pause the round' : 'Resume the round';
      }
      if (dirty || (R.running && clock().now() - lastSave > 15000)) save();
    }
    function startTick() {
      if (!tickT) tickT = setInterval(paint, 250);
    }
    function stopTick() { if (tickT) { clearInterval(tickT); tickT = null; } }
    function togglePause() {
      if (!R || R.stage !== 'run') return;
      if (R.running) { R.base = elapsed(); R.running = false; announce(`Paused at ${spoken(R.base)}.`); }
      else { R.running = true; runFrom = clock().now(); announce('Resumed.'); }
      paint();
      save();
    }
    function nextPhase() {
      const cur = phaseAt(elapsed());
      if (cur.i >= F.phases.length - 1) return;
      R.phase = cur.i + 1;
      paint();
      save();
    }
    async function finish() {
      const e = elapsed();
      const left = PL.total - e;
      if (left > MIN) {
        const ok = await SD.ui.confirm(`${mmss(left)} is left on the clock. Finish the round now and score it?`, { title: 'Finish the round?', ok: 'Finish and score' });
        if (!ok || destroyed || !R || R.stage !== 'run') return;
      }
      R.base = elapsed();
      R.running = false;
      R.finishedAt = isoNow();
      R.stage = 'score';
      if (editor) { editor.flush(); editor.destroy(); editor = null; }
      notice = '';
      save();
      renderScore();
    }
    async function start() {
      const other = data().mockActive;
      if (other && typeof other === 'object' && other.by !== 'widget') {
        const ok = await SD.ui.confirm('Another mock round is in progress on the mock page. Starting this one replaces it.', { title: 'Replace the round in progress?', ok: 'Start this round' });
        if (!ok || destroyed) return;
      }
      const fmt = setup.format;
      const id = `r${clock().now().toString(36)}`;
      F = fmt;
      PL = plan(F);
      R = { id, format: F.contentId || F.id, level: setup.level || F.level, prompt: setup.prompt, canvas: `mock-${id}`, stage: 'run', startedAt: isoNow(), finishedAt: null,
        base: 0, running: true, phase: 0, shown: -1, up: false, notes: {}, scores: {} };
      seedRound(R, F);
      runFrom = clock().now();
      notice = '';
      save();
      renderRun();
      const t = q('[data-mk-t]');
      if (t) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
    }

    // ---------------------------------------------------------------- stage: score
    function dimRow(d, i) {
      const p = promptById(R.prompt);
      const ex = p && p.rubric && p.rubric[d.key] ? p.rubric[d.key] : null;
      const t = levelIdx(R.level);
      const s = R.scores[d.key];
      return html`<fieldset class="mk-dim" data-dim="${d.key}" data-testid="mk-dim">
        <legend class="mk-dim-title"><span class="mk-dim-n nums">${i + 1}</span>${d.label}</legend>
        ${d.sde1 || d.sde2 || d.senior ? html`<dl class="mk-lv">${['sde1', 'sde2', 'senior'].map((k, j) => html`<div class="mk-lv-i${j === t ? ' is-bar' : ''}"><dt>${LEVEL_NAMES[j]} hire${j === t ? html` <span class="mk-bar-tag">the bar</span>` : ''}</dt><dd>${d[k] || '–'}</dd></div>`)}</dl>` : ''}
        ${ex ? html`<div class="mk-ex"><p><span class="mk-tag mk-tag-2">Sounds like a 2</span>${raw(ex.two || '')}</p><p><span class="mk-tag mk-tag-4">Sounds like a 4</span>${raw(ex.four || '')}</p></div>` : ''}
        <div class="mk-dim-score">${SD.ui.segmented({ name: `${uid}-s-${d.key}`, label: `${d.label}: your score from 1 to 4`, options: [1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) })), value: s != null ? String(s) : '', size: 'sm', testid: `mk-score-${d.key}` })}
          <span class="mk-means" data-means="${d.key}" data-testid="mk-means-${d.key}">${s ? scoreMeans(s, R.level) : ''}</span></div></fieldset>`;
    }
    function scaleText(level) {
      const t = levelIdx(level);
      const col = (k) => (k > 2 ? 'more than the senior column asks' : k < 0 ? 'less than the SDE-1 column' : `what the ${LEVEL_NAMES[k]} column describes`);
      return html`3 means you showed ${col(t)}; 4, ${col(t + 1)}; 2, ${col(t - 1)}; 1, ${t - 2 >= 0 ? `${col(t - 2)} or less` : 'less than that'}.`;
    }
    function renderScore() {
      stopTick();
      box.dataset.stage = 'score';
      const ds = dims();
      const p = promptById(R.prompt);
      body.innerHTML = String(html`<div class="mk-score">
        <header class="mk-score-head"><p class="mk-eyebrow">${p ? p.title : 'Mock round'} · ${mmss(R.base)} on the clock</p>
          <h2 class="mk-h2" id="${uid}-sh" tabindex="-1">Score the round</h2>
          <p class="mk-lead">Score each line honestly against the <strong>${levelName(R.level)}</strong> bar. ${scaleText(R.level)} A mean of 3 or more with no 1 suggests a hire at that level.${p && p.rubric ? ' The examples say what a 2 and a 4 sound like on this prompt.' : ''}</p></header>
        <div class="mk-score-grid">
          <div class="mk-rubric" data-testid="mk-rubric">${ds.map((d, i) => dimRow(d, i))}</div>
          <aside class="mk-score-side">
            <div class="mk-card mk-sticky">
              <div data-mk-verdict aria-live="polite" data-testid="mk-verdict-live">${verdictBox(verdict(R.scores, R.level, ds))}</div>
              <div class="mk-side-acts">${SD.ui.button({ label: 'Save my scores', icon: 'check', kind: 'primary', attrs: { 'data-mk': 'save' }, testid: 'mk-save', block: true })}
                ${btn({ label: 'Back to the round', icon: 'arrow-left', act: 'back', kind: 'ghost', testid: 'mk-back' })}</div>
              <p class="mk-fine">The model answers open after you save your scores.</p>
            </div>
            <figure class="mk-card mk-thumb"><div class="mk-thumb-svg">${raw(SD.canvas.svg(R.canvas, { label: 'Your drawing' }))}</div><figcaption>Your drawing · <a href="#/canvas/${encodeURIComponent(R.canvas)}">open it</a></figcaption></figure>
          </aside>
        </div>
        <p class="mk-foot">${btn({ label: 'Discard this round', icon: 'trash', act: 'discard', kind: 'ghost', testid: 'mk-discard' })}</p></div>`);
      const h = q(`#${uid}-sh`);
      if (h) h.focus({ preventScroll: false });
    }
    function verdictBox(v, o) {
      o = o || {};
      if (!v.n) return html`<div class="mk-v is-empty" data-testid="mk-verdict"><p class="mk-v-title">${icon('info', { size: 18 })}<span>No lines scored yet</span></p><p class="mk-v-text">Score all ${v.total} lines from 1 to 4.</p></div>`;
      if (!v.complete) return html`<div class="mk-v is-partial" data-testid="mk-verdict"><p class="mk-v-title">${icon('half-circle', { size: 18 })}<span>${v.n} of ${v.total} lines scored</span></p><p class="mk-v-text">Mean so far ${U.fmtNum(v.mean, 2)}, lowest ${v.min}.</p></div>`;
      const why = v.hire ? `Mean ${U.fmtNum(v.mean, 2)}, lowest ${v.min}: a mean of 3 or more with no 1.`
        : v.min <= 1 ? `Mean ${U.fmtNum(v.mean, 2)}, lowest ${v.min}: a 1 on any line means not yet. Fix that line first.`
          : `Mean ${U.fmtNum(v.mean, 2)}, lowest ${v.min}: below the mean of 3. Practise the two lowest lines next.`;
      return html`<div class="mk-v ${v.hire ? 'is-hire' : 'is-not'}" data-testid="mk-verdict" data-hire="${v.hire ? '1' : '0'}" data-suggested="${v.suggested || ''}">
        <p class="mk-v-title">${icon(v.hire ? 'check-circle' : 'alert', { size: 20 })}<span>${v.hire ? `Hire signal at ${v.name}` : `Not yet at ${v.name}`}</span></p>
        <p class="mk-v-text">${why}</p>
        <p class="mk-v-sub">${v.suggested ? html`These scores suggest <strong data-testid="mk-suggested">${LEVEL_NAMES[levelIdx(v.suggested)]}</strong>.` : html`These scores do not reach the SDE-1 bar yet.`}</p>
        <ol class="mk-ladder" role="list" aria-label="What the scores suggest at each level">${v.ladder.map((x) => html`<li class="${x.hire ? 'is-hire' : 'is-not'}${x.own ? ' is-own' : ''}" data-level="${x.level}">${icon(x.hire ? 'check' : 'x', { size: 14 })}<span class="mk-ladder-l">${x.name}</span><span class="mk-ladder-v">${x.hire ? 'Hire signal' : 'Not yet'}</span><span class="mk-ladder-m nums">mean ${U.fmtNum(x.mean, 2)}</span></li>`)}</ol>
        ${o.long ? html`<p class="mk-fine">You scored against the ${v.name} bar. For the other levels every score moves one step per level: a 3 at SDE-2 counts as a 4 at SDE-1 and a 2 at senior. Self-checked: you scored yourself against the rubric.</p>` : html`<p class="mk-fine">Self-checked: you scored yourself against the rubric.</p>`}</div>`;
    }
    function saveScores() {
      const ds = dims();
      const v = verdict(R.scores, R.level, ds);
      if (!v.complete) {
        const miss = ds.find((d) => !(Number(R.scores[d.key]) >= 1));
        SD.ui.toast(`Score all ${ds.length} lines first (${v.n} done).`, 'warn');
        const t = miss && q(`[data-dim="${miss.key}"] input`);
        if (t) t.focus();
        return;
      }
      const cur = phaseAt(R.base);
      const int = INTERRUPTIONS[R.interruption.k];
      const entry = {
        id: R.id, prompt: R.prompt, format: R.format, startedAt: R.startedAt, finishedAt: R.finishedAt || isoNow(), phase: cur.p.key,
        elapsed: Math.round(R.base / 1000), interruption: R.interruption.shown ? int.text : null, scores: {}, level: R.level, suggested: v.suggested,
        canvas: R.canvas, notes: String(R.notes.int || '').trim().slice(0, 2000),
      };
      for (const d of ds) entry.scores[d.key] = Number(R.scores[d.key]);
      if (!entry.notes) delete entry.notes;
      SD.store.update((d) => {
        d.mocks = Array.isArray(d.mocks) ? d.mocks : [];
        if (!d.mocks.some((m) => m && m.id === entry.id)) d.mocks.push(entry);
        if (d.mocks.length > 60) d.mocks.splice(0, d.mocks.length - 60);
        if (d.mockActive && d.mockActive.id === R.id) d.mockActive = null;
        const c = d.canvases && d.canvases[R.canvas];
        if (c && !c.committed) c.committed = entry.finishedAt;
      }, { mock: R.id, finished: true });
      result = { entry, v };
      SD.ui.toast('Round saved to your mock history.', 'ok');
      renderResult();
    }

    // ---------------------------------------------------------------- stage: result
    function renderResult() {
      stopTick();
      box.dataset.stage = 'result';
      const { entry, v } = result;
      const p = promptById(entry.prompt);
      const ds = dims();
      const int = R.interruption.shown ? INTERRUPTIONS[R.interruption.k] : null;
      const models = [];
      if (p && p.sde2) models.push({ id: 'sde2', label: 'SDE-2 model', html: String(html`<div class="prose mk-prose">${raw(p.sde2)}</div>`) });
      if (p && p.senior) models.push({ id: 'senior', label: 'Senior model', html: String(html`<div class="prose mk-prose">${raw(p.senior)}</div>`) });
      body.innerHTML = String(html`<div class="mk-result">
        <header class="mk-score-head"><p class="mk-eyebrow">${p ? p.title : entry.prompt} · ${F.title}</p><h2 class="mk-h2" id="${uid}-rh" tabindex="-1">Your result</h2></header>
        <div class="mk-result-top">
          <div class="mk-card">${verdictBox(v, { long: true })}</div>
          <div class="mk-card"><table class="mk-table" data-testid="mk-dims"><caption class="visually-hidden">Your scores and what each suggests</caption>
            <thead><tr><th scope="col">Dimension</th><th scope="col" class="nums">Score</th><th scope="col">Suggests</th></tr></thead>
            <tbody>${ds.map((d) => html`<tr><th scope="row">${d.label}</th><td class="nums"><span class="mk-chip mk-chip-${entry.scores[d.key]}">${entry.scores[d.key]}</span></td><td>${scoreMeans(entry.scores[d.key], entry.level)}</td></tr>`)}</tbody></table></div>
        </div>
        <section class="mk-models" aria-labelledby="${uid}-mh" data-testid="mk-models">
          <h2 class="mk-h2" id="${uid}-mh">Model answers</h2>
          <p class="mk-lead">Compare one decision at a time. Where the model differs, note why it wins: the numbers, the failure it avoids or the cost it saves.</p>
          <div class="mk-models-grid">
            <div class="mk-models-main">${models.length ? SD.ui.tabs({ id: `${uid}-models`, label: 'Model answers', tabs: models }) : html`<p class="muted">This prompt has no model answers in this build.</p>`}</div>
            <aside class="mk-yours" aria-label="Your round">
              <figure class="mk-card mk-thumb"><div class="mk-thumb-svg">${raw(SD.canvas.svg(entry.canvas, { label: 'Your drawing' }))}</div><figcaption>Your drawing · <a href="#/canvas/${encodeURIComponent(entry.canvas)}">open it next to the model</a></figcaption></figure>
              ${int ? html`<div class="mk-card mk-int-done"><p class="mk-int-head">${icon('alert', { size: 16 })}<span>Your interruption</span></p><p><strong>${int.text}</strong></p>${entry.notes ? html`<p class="mk-int-you">${entry.notes}</p>` : html`<p class="mk-fine">You did not write down the change.</p>`}</div>` : ''}
            </aside>
          </div>
        </section>
        <div class="mk-again">${SD.ui.button({ label: 'Start another round', icon: 'play', kind: 'primary', attrs: { 'data-mk': 'again' }, testid: 'mk-again' })}${SD.ui.button({ label: 'Mock history', href: '#/interview/mock', kind: 'ghost', icon: 'trophy' })}</div></div>`);
      SD.embeds.hydrate(body.querySelector('.mk-models'));
      const h = q(`#${uid}-rh`);
      if (h) h.focus({ preventScroll: false });
      announce(v.hire ? `Hire signal at ${v.name}.` : `Not yet at ${v.name}.`);
    }

    // ---------------------------------------------------------------- events
    const onClick = async (e) => {
      const b = e.target.closest('[data-mk]');
      if (!b || !box.contains(b) || b.disabled) return;
      const a = b.getAttribute('data-mk');
      if (a === 'another') {
        if (!setup.order.length) return;
        setup.i = (setup.i + 1) % setup.order.length;
        setup.prompt = setup.order[setup.i];
        renderSetup();
        const nb = q('[data-mk="another"]');
        if (nb) nb.focus();
        announce(`New prompt: ${(promptById(setup.prompt) || {}).title || ''}.`);
      } else if (a === 'start') start();
      else if (a === 'pause') togglePause();
      else if (a === 'next') nextPhase();
      else if (a === 'finish') finish();
      else if (a === 'back') {
        R.stage = 'run';
        R.finishedAt = null;
        R.running = false;
        notice = 'Back in the round, paused. Press Resume to carry on.';
        save();
        renderRun();
      } else if (a === 'save') saveScores();
      else if (a === 'again') {
        R = null; F = null; result = null; notice = '';
        newSetup();
        renderSetup();
        const s = q('[data-mk="start"]');
        if (s) s.focus();
      } else if (a === 'discard') {
        const ok = await SD.ui.confirm('The round is dropped and nothing is scored. Your drawing stays under Design canvases.', { title: 'Discard this round?', ok: 'Discard', danger: true });
        if (!ok || destroyed) return;
        if (editor) { editor.flush(); editor.destroy(); editor = null; }
        stopTick();
        if (R && data().mockActive && data().mockActive.id === R.id) SD.store.update((d) => { d.mockActive = null; }, { mock: 'discard' });
        R = null; F = null; notice = 'Round discarded.';
        newSetup();
        renderSetup();
      }
    };
    const onChange = (e) => {
      const t = e.target;
      if (!box.contains(t)) return;
      if (t.getAttribute('data-mk-in') === 'prompt' && setup) {
        setup.prompt = t.value;
        setup.i = Math.max(0, setup.order.indexOf(t.value));
        renderSetup();
        const s = q('[data-mk-in="prompt"]');
        if (s) { s.closest('details').open = true; s.focus(); }
        return;
      }
      if (t.name === `${uid}-fmt` && setup) {
        setup.format = format(t.value);
        renderSetup();
        const r = q(`input[name="${uid}-fmt"]:checked`);
        if (r) r.focus();
        return;
      }
      const m = R && R.stage === 'score' && t.name && t.name.startsWith(`${uid}-s-`) ? t.name.slice(`${uid}-s-`.length) : null;
      if (m) {
        R.scores[m] = Number(t.value);
        setText(q(`[data-means="${m}"]`), scoreMeans(R.scores[m], R.level));
        const vb = q('[data-mk-verdict]');
        if (vb) vb.innerHTML = String(verdictBox(verdict(R.scores, R.level)));
        save();
      }
    };
    const onInput = (e) => {
      const t = e.target;
      if (!R || t.getAttribute('data-mk-in') !== 'int' || !box.contains(t)) return;
      const v = String(t.value).slice(0, 2000);
      if (v.trim()) R.notes.int = v; else delete R.notes.int;
      saveSoon();
    };
    box.addEventListener('click', onClick);
    box.addEventListener('change', onChange);
    box.addEventListener('input', onInput);
    offs.push(clock().onTick(() => paint()));
    if (SD.store) {
      offs.push(SD.store.on('flush', () => { if (!destroyed && R && !result) { saveSoon.cancel(); save(); } }));
      offs.push(SD.store.on('replaced', () => {
        if (destroyed) return;
        const a = active();
        if (editor) { editor.destroy(); editor = null; }
        stopTick();
        result = null;
        if (a) { notice = ''; fromStored(a); if (R.stage === 'score') renderScore(); else renderRun(); }
        else { R = null; F = null; newSetup(); renderSetup(); }
      }));
    }

    // ---------------------------------------------------------------- first paint
    const a = active();
    if (a) {
      fromStored(a);
      const want = cfg.format ? format(cfg.format) : null;
      if (want && want.id !== F.id) notice = `${notice ? `${notice} ` : ''}Your ${F.title} round is still in progress, so it continues here. Finish or discard it to start a ${want.title}.`;
      if (R.stage === 'score') renderScore(); else renderRun();
    } else {
      newSetup();
      renderSetup();
    }

    return {
      el: box,
      /** The round in progress in its stored form, or null. */
      state: () => (R ? stored() : null),
      stage: () => box.dataset.stage,
      editor: () => editor,
      destroy() {
        if (destroyed) return;
        if (R && !result && R.stage !== 'setup') { saveSoon.cancel(); save(); }
        destroyed = true;
        stopTick();
        clearTimeout(sayT);
        if (editor) { try { editor.destroy(); } catch (e) { console.error(e); } editor = null; }
        offs.forEach((f) => { try { f(); } catch (e) { /* ignore */ } });
        box.removeEventListener('click', onClick);
        box.removeEventListener('change', onChange);
        box.removeEventListener('input', onInput);
      },
    };
  }

  SD.mock = Object.assign(SD.mock || {}, {
    PHASES, INTERRUPTIONS, DIMS, formats, format, prompts, promptById, promptOrder, dims, verdict, scoreMeans, plan, active, discard,
    /** Whether the bank is empty and the built-in samples are in use. */
    usingSamples: () => !bank().length,
  });

  SD.widgets.register('mock', {
    title: 'Timed mock round',
    label: 'Self-checked',
    /** config: { format: "hld-sde2" | "hld-senior" | a content format id, level, prompt: a prompt id, seed } */
    mount,
  });
})(typeof window !== 'undefined' ? window : globalThis);
