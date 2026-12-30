/* 34-practice.js — Practice hub, labs, quizzes, mixed/retry/catch-up, flashcards, scenario drills, simulators,
 * the widget registry (GA.widgets + ctx.ui.stepper) and a store-only ZIP writer (GA.zip). */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;
  // Tile titles follow the page's h1, so they are h2 elements (axe heading-order) drawn at the h3 size of styles.css.
  const TILE_TITLE = 'font-size:1.17rem;';

  // ------------------------------------------------------------------ ZIP (store method, CRC32, UTF-8 names)
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  GA.zip = function (files) {
    const enc = new TextEncoder();
    const chunks = [], central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff;
    const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;
    for (const f of files) {
      const name = enc.encode(f.name);
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      chunks.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true); ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true);
      ch.setUint32(38, (f.name.endsWith('.sh') ? 0o100755 : 0o100644) << 16 >>> 0, true); ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  };
  GA.crc32 = crc32;

  // ------------------------------------------------------------------ widgets registry and stepper
  const registry = {};
  let live = null;
  function announce(text) {
    if (!live) { live = h('div', { class: 'visually-hidden', 'aria-live': 'polite', role: 'status' }); document.body.appendChild(live); }
    live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30);
  }
  // Elements whose own keys win inside a stepper region: Space presses or toggles them, arrows move inside them.
  const OWN_SPACE = /^(BUTTON|A|SUMMARY|AUDIO|VIDEO)$/;
  const OWN_SPACE_ROLE = /^(button|link|checkbox|radio|switch|tab|menuitem|menuitemcheckbox|menuitemradio|option|treeitem|gridcell)$/;
  const OWN_ARROW_ROLE = /^(radio|tab|slider|spinbutton|menuitem|menuitemcheckbox|menuitemradio|option|treeitem|gridcell|scrollbar)$/;
  /** B5 step-through controls: Play (Pause), Step, Reset, Speed and a live status line.
   *  Keys: Space plays or pauses, the right arrow steps, R resets. They act only while focus is on these controls or
   *  inside the stepper's region: `container` plus opts.region (an element or a list of them: the part of the widget
   *  the steps drive). Elsewhere in a widget, and on a button, link or form field inside the region, Space and the
   *  arrows keep their usual job. Under reduced motion (the setting or the system's) Play never runs a timer: it shows
   *  the last step at once, and every step is drawn instantly. */
  function stepper(container, { total, onStep, onReset, label, region } = {}) {
    let i = -1, timer = null, speed = 1;
    const status = h('span', { class: 'stepper-status muted small', 'aria-live': 'polite' });
    const btn = (lbl, icon, fn, extra) => { const b = h('button', Object.assign({ type: 'button', class: 'btn small' }, extra || {}), GA.iconEl(icon, { size: 16 }), lbl); b.addEventListener('click', fn); return b; };
    const playB = btn('Play', 'play', () => (timer ? pause() : play()));
    const stepB = btn('Step', 'step', () => { pause(); step(); });
    const resetB = btn('Reset', 'reset', () => reset());
    const speedSel = h('select', { 'aria-label': 'Speed', class: 'speed', style: 'width:auto;min-height:32px;padding:2px 8px' }, h('option', { value: '0.5' }, '0.5×'), h('option', { value: '1', selected: true }, '1×'), h('option', { value: '2' }, '2×'));
    speedSel.addEventListener('change', () => { speed = Number(speedSel.value); if (timer) { pause(); play(); } });
    const bar = h('div', { class: 'stepper', role: 'group', 'aria-label': 'Simulator controls', 'aria-keyshortcuts': 'Space ArrowRight R' }, playB, stepB, resetB, speedSel, status);
    container.appendChild(bar);
    const draw = () => {
      status.textContent = i < 0 ? `Ready · ${total} steps` : `Step ${i + 1} of ${total}${label ? ': ' + label(i) : ''}`;
      playB.lastChild.textContent = timer ? 'Pause' : 'Play';
      const end = i >= total - 1;
      if (end && document.activeElement === stepB) resetB.focus();   // a disabled button would drop keyboard focus
      stepB.disabled = end;
    };
    const say = () => { if (label && i >= 0) announce(`Step ${i + 1}: ${label(i)}`); };
    const advance = () => { i++; try { onStep && onStep(i); } catch (e) { console.error(e); } };
    function step() { if (i >= total - 1) { pause(); return; } advance(); draw(); say(); }
    /** Show step n (0-based) at once: every step up to it runs in order, without a timer, and only the last is announced. */
    function go(n) { reset(true); const last = Math.min(n, total - 1); while (i < last) advance(); draw(); say(); }
    function play() {
      if (GA.reducedMotion()) { go(total - 1); return; }      // reduced motion: no auto-play, the last step at once
      if (i >= total - 1) reset();
      timer = setInterval(step, 1400 / speed); draw();
    }
    function pause() { clearInterval(timer); timer = null; draw(); }
    function reset(quiet) { clearInterval(timer); timer = null; i = -1; try { onReset && onReset(); } catch (e) { console.error(e); } if (!quiet) draw(); }
    function onKey(e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;      // Ctrl+R still reloads; handled once
      const space = e.key === ' ' || e.key === 'Spacebar', right = e.key === 'ArrowRight', r = e.key === 'r' || e.key === 'R';
      if (!space && !right && !r) return;
      const t = e.target;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;   // typing and choosing keep their keys
      if (!bar.contains(t)) {                                    // the region, outside the stepper's own controls
        const role = (t.getAttribute && t.getAttribute('role')) || '';
        if (space && (OWN_SPACE.test(t.tagName) || OWN_SPACE_ROLE.test(role))) return;
        if (right && OWN_ARROW_ROLE.test(role)) return;
      }
      e.preventDefault();
      if (space) { if (timer) pause(); else play(); } else if (right) { pause(); step(); } else reset();
    }
    const extra = !region ? [] : region.nodeType ? [region] : Array.from(region);
    const roots = [container].concat(extra).filter((x, k, a) => x && x.addEventListener && a.indexOf(x) === k);
    roots.forEach((el) => el.addEventListener('keydown', onKey));
    draw();
    return { step, play, pause, reset: () => reset(), go, get index() { return i; } };
  }
  GA.widgets = {
    register(id, def) { registry[id] = def; },
    list() { return Object.entries(registry).map(([id, d]) => Object.assign({ id }, d)); },
    has(id) { return !!registry[id]; },
    /** opts.page: mounted on its own simulator page, so no "Open full screen" link to the page itself. */
    mount(el, id, opts) {
      const def = registry[id];
      el.innerHTML = '';
      if (!def) { el.appendChild(h('p', { class: 'muted' }, 'This simulator is not available in this build.')); return null; }
      const own = !!(opts && opts.page);
      // The title is an h3 and widgets head their parts with h4 and h5: the shell sits under a lesson's h2.
      const shell = h('section', { class: 'widget-shell card', 'aria-label': def.title || id, tabindex: '-1' },
        h('div', { class: 'card-head' }, h('div', null, h('p', { class: 'eyebrow', style: 'margin:0' }, def.simulated ? 'Simulator · Simulated' : 'Interactive'), h('h3', { style: 'margin:.1em 0 0' }, def.title || id),
          def.summary ? h('p', { class: 'card-sub' }, def.summary) : null), own ? null : h('a', { class: 'btn small ghost no-print', href: `#/practice/sim/${id}` }, 'Open full screen')));
      const body = h('div', { class: 'widget-body' });
      shell.appendChild(body);
      el.appendChild(shell);
      const ctx = {
        data: (D.recordings || {})[id], matrix: D.matrix, facts: D.facts, reducedMotion: GA.reducedMotion(), announce,
        theme: document.documentElement.dataset.theme,
        state: { get: () => (store.state.widgets[id] || {}), set: (obj) => store.update((s) => { s.widgets[id] = Object.assign({}, s.widgets[id] || {}, obj); }, { silent: true }) },
        ui: { stepper, tabs: GA.ui.tabs, toast: GA.ui.toast }, fmt: GA.fmt, h: GA.h,
      };
      try { const c = def.mount(body, ctx); return c || null; } catch (e) { console.error(e); body.appendChild(h('p', { class: 'muted' }, `The simulator failed to start: ${e.message}`)); return null; }
    },
  };

  // ------------------------------------------------------------------ pages
  function page(title, eyebrow, lead) {
    const p = h('div', { class: 'page' });
    p.appendChild(h('div', { class: 'crumbs' }, h('a', { href: '#/practice' }, 'Practice'), eyebrow ? [h('span', null, '›'), h('span', null, eyebrow)] : null));
    p.appendChild(h('div', { class: 'page-head' }, h('div', null, h('h1', null, title), lead ? h('p', { class: 'lead', style: 'margin-bottom:0' }, lead) : null)));
    return p;
  }

  function renderHub(params, main) {
    const p = h('div', { class: 'page' });
    p.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Practice'), h('h1', null, 'Practice'), h('p', { class: 'lead', style: 'margin-bottom:0' }, 'Retrieval beats re-reading: quizzes, spaced flashcards, hands-on labs, timed drills and simulators.'))));
    const due = GA.cards.dueCount();
    const labs = D.plan.filter((e) => e.kind === 'lab');
    const tiles = [
      ['cards', 'Flashcards', due ? `${due} due now` : 'Spaced review deck', '#/practice/cards'],
      ['lab', 'Labs', `${labs.filter((e) => { const s = GA.plan.statusOf(e); return s && s.status === 'done'; }).length}/${labs.length} complete`, '#/practice/labs'],
      ['quiz', 'Module quizzes', `${D.modules.length} modules`, '#/practice/quizzes'],
      ['target', 'Weekly mixed quiz', 'Interleaves earlier modules', '#/practice/mixed'],
      ['reset', 'Retry incorrect', `${GA.quiz.retryPool(50).length} to retry`, '#/practice/retry'],
      ['timer', 'Scenario drills', `${((D.interview && D.interview.drills) || []).length} timed troubleshooting drills`, '#/practice/drills'],
      ['sim', 'Simulators', `${GA.widgets.list().length} interactive simulators`, '#/practice/sims'],
    ];
    p.appendChild(h('div', { class: 'grid three' }, tiles.map(([ic, t, sub, href]) => h('a', { class: 'card hub-tile', href }, GA.iconEl(ic, { size: 26 }), h('h2', { style: TILE_TITLE + 'margin:.4em 0 .1em' }, t), h('p', { class: 'muted small', style: 'margin:0' }, sub)))));
    main.appendChild(p);
  }

  function renderLabs(params, main) {
    const p = page('Labs', 'Labs', 'Each lab runs on your machine (Windows 11 with WSL 2, macOS or Linux), offline by default against fixtures and local models, and ends with a verify script that prints PASS or FAIL.');
    for (const m of D.modules) {
      if (!(m.labs || []).length) continue;
      p.appendChild(h('h2', null, `Module ${m.num}: ${m.title}`));
      for (const lab of m.labs) {
        const st = GA.plan.statusOf({ id: lab.id, kind: 'lab' });
        p.appendChild(h('a', { class: ['session-row', 'kind-lab', st && st.status === 'done' && 'done'], href: `#/practice/lab/${lab.id}`, style: 'text-decoration:none;color:inherit' },
          h('span', { class: 'n' }, 'Lab'), h('div', null, h('div', { class: 't' }, lab.title), h('div', { class: 'm' }, `${lab.num || ''} · ${lab.minutes || 60} min${lab.project ? ' · ' + lab.project : ''}`)),
          st && st.status === 'done' ? GA.ui.badge('Done', 'ok') : GA.ui.badge('Open', 'muted')));
      }
    }
    if (!D.modules.some((m) => (m.labs || []).length)) p.appendChild(GA.ui.empty('No labs in this build.'));
    main.appendChild(p);
  }

  function renderLabRoute(params, main) { const p = h('div', { class: 'page narrow' }); main.appendChild(p); GA.learn.renderLab(p, params.id, {}); }

  function renderQuizzes(params, main) {
    const p = page('Module quizzes', 'Quizzes', '10–15 questions per module. Every option is explained; misses feed your weakest areas and the retry list.');
    for (const m of D.modules) {
      const att = store.state.quiz[`${m.id}-quiz`] || [];
      const best = att.length ? Math.max(...att.map((a) => (a.total ? a.score / a.total : 0))) : null;
      p.appendChild(h('a', { class: 'session-row', href: `#/practice/quiz/${m.id}`, style: 'text-decoration:none;color:inherit' }, h('span', { class: 'n' }, `M${m.num}`),
        h('div', null, h('div', { class: 't' }, m.title), h('div', { class: 'm' }, `${(m.quiz || []).length} questions${best != null ? ' · best ' + GA.fmt.pct(best) : ''}`)), GA.ui.badge(best != null ? GA.fmt.pct(best) : 'Start', best != null && best >= 0.8 ? 'ok' : 'muted')));
    }
    main.appendChild(p);
  }
  function renderQuiz(params, main) {
    const m = GA.idx.module[params.module];
    const p = page(m ? `Quiz: Module ${m.num}` : 'Quiz', 'Module quiz', m ? m.title : '');
    const box = h('div');
    p.appendChild(box);
    main.appendChild(p);
    if (m) GA.quiz.render(box, m.quiz || [], { id: `${m.id}-quiz`, mode: 'quiz' });
  }
  function renderMixed(params, main) {
    const p = page('Weekly mixed quiz', 'Mixed quiz', 'Twelve questions interleaved across the modules you have started, weighted towards recent misses.');
    const started = D.modules.filter((m) => (m.lessons || []).some((L) => store.state.lessons[L.id])).map((m) => m.id);
    const box = h('div');
    p.appendChild(box);
    main.appendChild(p);
    GA.quiz.render(box, GA.quiz.mixed({ modules: started.length ? started : D.modules.slice(0, 2).map((m) => m.id), count: 12, weakFirst: true }), { id: 'mixed-weekly', mode: 'review' });
  }
  function renderRetry(params, main) {
    const p = page('Retry incorrect', 'Retry', 'Questions you answered wrongly last time, most-missed first.');
    const qs = GA.quiz.retryPool(15);
    const box = h('div');
    p.appendChild(box);
    main.appendChild(p);
    if (!qs.length) box.appendChild(GA.ui.empty('Nothing to retry: every question you have seen was answered correctly last time.'));
    else GA.quiz.render(box, qs, { id: 'retry', mode: 'review' });
  }
  function renderCatchup(params, main) {
    const p = page('15-minute catch-up', 'Catch-up', 'Back after a break? Clear up to ten due flashcards, then answer six mixed questions.');
    const a = h('div'), b = h('div');
    p.append(h('h2', null, '1. Due flashcards'), a, h('h2', null, '2. Six mixed questions'), b);
    main.appendChild(p);
    GA.cards.renderReview(a, { limit: 10 });
    const started = D.modules.filter((m) => (m.lessons || []).some((L) => store.state.lessons[L.id])).map((m) => m.id);
    GA.quiz.render(b, GA.quiz.mixed({ modules: started, count: 6, weakFirst: true }), { id: 'mixed-catchup', mode: 'review' });
  }
  function renderCards(params, main) {
    const p = page('Flashcards', 'Flashcards', 'Leitner boxes at 1, 3, 7, 16 and 35 days. Rate honestly: Again resets a card to tomorrow.');
    const total = Object.keys(store.state.cards).length;
    const boxes = [1, 2, 3, 4, 5].map((b) => Object.values(store.state.cards).filter((c) => (c.box || 1) === b).length);
    p.appendChild(h('div', { class: 'grid four' }, h('div', { class: 'stat' }, h('div', { class: 'v' }, String(GA.cards.dueCount())), h('div', { class: 'k' }, 'due now')), h('div', { class: 'stat' }, h('div', { class: 'v' }, String(total)), h('div', { class: 'k' }, 'in the deck')),
      h('div', { class: 'stat wide-stat' }, h('div', { class: 'v' }, boxes.join(' · ')), h('div', { class: 'k' }, 'cards in boxes 1–5 (1, 3, 7, 16 and 35 days)'))));
    const r = h('div', { style: 'margin-top:16px' });
    p.appendChild(r);
    p.appendChild(GA.cards.addForm(() => GA.router.resolve()));
    main.appendChild(p);
    GA.cards.renderReview(r, { limit: 60 });
  }

  function renderDrills(params, main) {
    const p = page('Scenario drills', 'Drills', 'Timed troubleshooting drills from real failure patterns: read the evidence, write your diagnosis, then compare.');
    const drills = (D.interview && D.interview.drills) || [];
    if (!drills.length) p.appendChild(GA.ui.empty('Scenario drills are not in this build yet.', { href: '#/interview', label: 'Practise with the question bank meanwhile' }));
    for (const d of drills) p.appendChild(h('a', { class: 'session-row', href: `#/practice/drill/${d.id}`, style: 'text-decoration:none;color:inherit' }, h('span', { class: 'n' }, `${d.minutes || 10}′`),
      h('div', null, h('div', { class: 't' }, d.title), h('div', { class: 'm' }, (d.modules || []).map((x) => (GA.idx.module[x] ? `M${GA.idx.module[x].num}` : x)).join(', '))), GA.ui.badge('Drill', 'warn')));
    main.appendChild(p);
  }
  function renderDrill(params, main) {
    const d = ((D.interview && D.interview.drills) || []).find((x) => x.id === params.id);
    const p = page(d ? d.title : 'Drill', 'Drill');
    main.appendChild(p);
    if (!d) return;
    let left = (d.minutes || 10) * 60;
    const clock = h('span', { class: 'badge accent', role: 'timer' });
    const tick = () => { clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`; };
    tick();
    const t = setInterval(() => { left = Math.max(0, left - 1); tick(); if (!left) { clearInterval(t); GA.ui.toast('Time is up. Reveal the model answer and compare.'); } }, 1000);
    p.appendChild(h('div', { class: 'btn-row' }, clock));
    if (d.scenario_html) p.appendChild(GA.ui.card({ title: 'Scenario', body: GA.ui.enhance(h('div', { html: d.scenario_html })) }));
    if (d.evidence_html) p.appendChild(GA.ui.card({ title: 'Evidence', body: GA.ui.enhance(h('div', { html: d.evidence_html })) }));
    if (d.questions) p.appendChild(GA.ui.card({ title: 'Answer these', body: h('ol', null, (Array.isArray(d.questions) ? d.questions : [d.questions]).map((q) => h('li', { html: typeof q === 'string' ? q : (q.q_html || q.text_html || '') }))) }));
    const ta = h('textarea', { id: 'drill-answer', rows: '6', placeholder: 'Your diagnosis: root cause, fix, and how you would prevent it.', value: (store.state.widgets.drills || {})[d.id] || '' });
    ta.addEventListener('input', () => store.update((s) => { s.widgets.drills = s.widgets.drills || {}; s.widgets.drills[d.id] = ta.value.slice(0, 4000); }, { silent: true }));
    p.appendChild(GA.ui.card({ title: 'Your answer', body: h('div', { class: 'field' }, h('label', { for: 'drill-answer', class: 'visually-hidden' }, 'Your answer'), ta) }));
    p.appendChild(GA.ui.accordion({ title: 'Reveal: root cause, fix, prevention and model answer', render: (el) => {
      for (const [k, label] of [['root_cause_html', 'Root cause'], ['fix_html', 'Fix'], ['prevention_html', 'Prevention'], ['model_answer_html', 'Model answer']]) if (d[k]) { el.appendChild(h('h3', null, label)); el.appendChild(GA.ui.enhance(h('div', { html: d[k] }))); }
      store.update((s) => { s.widgets.drillsDone = s.widgets.drillsDone || {}; s.widgets.drillsDone[d.id] = GA.today(); }, { silent: true });
    } }));
    return () => clearInterval(t);
  }

  function renderSims(params, main) {
    const p = page('Simulators', 'Simulators', 'Interactive simulators built on real recordings and real maths. Each one also appears inside its lesson.');
    const list = GA.widgets.list();
    if (!list.length) p.appendChild(GA.ui.empty('No simulators in this build.'));
    p.appendChild(h('div', { class: 'grid two' }, list.map((w) => h('a', { class: 'card hub-tile', href: `#/practice/sim/${w.id}` }, GA.iconEl('sim', { size: 24 }), h('h2', { style: TILE_TITLE + 'margin:.4em 0 .1em' }, w.title || w.id),
      h('p', { class: 'muted small', style: 'margin:0' }, w.summary || ''), w.lesson && GA.idx.lesson[w.lesson] ? h('p', { class: 'small', style: 'margin:.4em 0 0' }, `Lesson ${GA.idx.lesson[w.lesson].num}`) : null))));
    main.appendChild(p);
  }
  function renderSim(params, main) {
    const p = page((GA.widgets.list().find((w) => w.id === params.id) || {}).title || 'Simulator', 'Simulator');
    // The widget's own outline starts at h3 (its title) because in a lesson it sits under the h2 "How it works". Here
    // it follows the page's h1, so a level-2 section heading keeps the levels consecutive (h1, h2, h3, h4) without
    // repeating the title on screen.
    const el = h('div');
    p.appendChild(h('section', { 'aria-labelledby': 'sim-heading' }, h('h2', { id: 'sim-heading', class: 'visually-hidden' }, 'Simulator'), el));
    main.appendChild(p);
    const cleanup = GA.widgets.mount(el, params.id, { page: true });
    return typeof cleanup === 'function' ? cleanup : null;
  }

  GA.router.register('/practice', renderHub, { title: 'Practice' });
  GA.router.register('/practice/labs', renderLabs, { title: 'Labs' });
  GA.router.register('/practice/lab/:id', renderLabRoute, { title: (p) => (GA.idx.lab[p.id] || {}).title || 'Lab' });
  GA.router.register('/practice/quizzes', renderQuizzes, { title: 'Module quizzes' });
  GA.router.register('/practice/quiz/:module', renderQuiz, { title: 'Quiz' });
  GA.router.register('/practice/mixed', renderMixed, { title: 'Weekly mixed quiz' });
  GA.router.register('/practice/retry', renderRetry, { title: 'Retry incorrect' });
  GA.router.register('/practice/catchup', renderCatchup, { title: 'Catch-up' });
  GA.router.register('/practice/cards', renderCards, { title: 'Flashcards' });
  GA.router.register('/practice/drills', renderDrills, { title: 'Scenario drills' });
  GA.router.register('/practice/drill/:id', renderDrill, { title: 'Drill' });
  GA.router.register('/practice/sims', renderSims, { title: 'Simulators' });
  GA.router.register('/practice/sim/:id', renderSim, { title: 'Simulator' });
})();
