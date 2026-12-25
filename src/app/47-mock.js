/* #/interview/mock — the mock formats (SD.C.interview.formats, else the BRIEF A10 table), a launcher for each, the
   round in progress and the history of scored rounds with the level each suggests.
   #/interview/mock/<format> — one round. The HLD formats mount the "mock" widget when it is registered; otherwise
   (and for LLD discussion, machine coding, estimation lightning and behavioural) this file runs the round: an unseen
   prompt, the clock with its phases, notes or the canvas, then a self-scoring rubric. Finished rounds go to mocks;
   a round in progress is kept in mockActive (by: "screens") so a reload resumes it. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const C = () => SD.C;
  const D = () => SD.store.data;

  const ph = (name, minutes, hint) => ({ name, minutes, hint });
  const DEFAULT_FORMATS = [
    { id: 'hld-sde2', kind: 'hld', level: 'SDE-2', title: 'HLD round (SDE-2)', minutes: 45, structure: 'Requirements 5, estimates 5, API and data 8, high-level design 12, deep dives 12, wrap-up 3',
      phases: [ph('Requirements', 5, 'Features, non-goals and numeric targets.'), ph('Estimates', 5, 'What number drives the design?'), ph('API and data model', 8, 'Resources, keys and the access patterns.'), ph('High-level design', 12, 'Components, sync and async on purpose; trace one request.'), ph('Deep dives', 12, 'Two areas, with mechanisms and numbers.'), ph('Wrap-up', 3, 'Summarise, name the risks, invite the next question.')] },
    { id: 'hld-senior', kind: 'hld', level: 'senior', title: 'HLD round (senior)', minutes: 60, structure: 'As the SDE-2 round, plus failure modes, multi-region, cost and an interviewer-chosen second deep dive',
      phases: [ph('Requirements', 5, 'Scope from business impact; hidden constraints.'), ph('Estimates', 5, 'Numbers, including cost, that rule options in or out.'), ph('API and data model', 8, 'Evolution, tenancy and the data lifecycle.'), ph('High-level design', 12, 'Right-sized: no needless complexity.'), ph('Deep dive', 12, 'The hardest area, alternatives quantified.'), ph('Failure modes, multi-region and cost', 8, 'Degradation, RPO and RTO, the monthly bill.'), ph('Second deep dive', 7, 'The area the interviewer chooses.'), ph('Wrap-up', 3, 'Lead the summary; absorb the interruption.')] },
    { id: 'lld', kind: 'lld', level: 'SDE-2', title: 'LLD discussion', minutes: 45, structure: 'Requirements, class diagram, key methods, one sequence diagram, one concurrency question',
      phases: [ph('Requirements', 8, 'Features, non-goals and likely extensions.'), ph('Class diagram', 12, 'Entities, value objects, services and relationships.'), ph('Key methods', 10, 'Signatures, validation and exceptions.'), ph('Sequence diagram', 8, 'One use case, call by call.'), ph('Concurrency question', 7, 'Name the shared state and protect it.')] },
    { id: 'mc', kind: 'mc', level: 'SDE-2', title: 'Machine coding', minutes: 60, structure: '60 minutes in the plan, 90 optional: build and demo tests, then a surprise extension or a code review',
      phases: [ph('Read and model', 10, 'Requirements, extensions, a 10-minute class sketch.'), ph('Build in slices', 35, 'Thin working slices with tests, narrating.'), ph('Demo tests', 5, 'Run from main; show every requirement.'), ph('Surprise extension', 10, 'Absorb it without breaking the old tests.')] },
    { id: 'estimation', kind: 'estimation', level: 'SDE-2', title: 'Estimation lightning', minutes: 10, structure: 'Three prompts, three minutes each', phases: [ph('Prompt 1', 3), ph('Prompt 2', 3), ph('Prompt 3', 3), ph('Review', 1)] },
    { id: 'behavioural', kind: 'behavioural', level: 'SDE-2', title: 'Behavioural', minutes: 30, structure: 'Four STAR stories tied to P1 to P4: ownership, conflict, failure, learning', phases: [ph('Ownership', 7), ph('Conflict', 7), ph('Failure', 7), ph('Learning', 7), ph('Questions for them', 2)] },
  ];
  const kindOf = (f) => { const s = `${f.id || ''} ${f.title || ''}`.toLowerCase(); return /senior/.test(s) ? 'hld-senior' : /hld|high-level|sde-?2/.test(s) ? 'hld-sde2' : /lld|low-level/.test(s) ? 'lld' : /machine|coding|\bmc\b/.test(s) ? 'mc' : /estimat/.test(s) ? 'estimation' : /behav|star/.test(s) ? 'behavioural' : null; };
  /** Formats: content values over the BRIEF defaults; content-only formats are listed too. */
  L.mockFormats = function () {
    const content = ((C().interview || {}).formats || []).filter((f) => f && f.id);
    const out = DEFAULT_FORMATS.map((d) => {
      const c = content.find((f) => kindOf(f) === d.id);
      if (!c) return Object.assign({}, d);
      const phases = Array.isArray(c.phases) && c.phases.length ? c.phases.map((p) => ph(p.name || p.title || 'Phase', Number(p.minutes) || 1, p.hint || p.prompt || '')) : d.phases;
      return Object.assign({}, d, { contentId: c.id, title: c.title || d.title, minutes: Number(c.minutes) || d.minutes, structure: c.structure || (Array.isArray(c.phases) && c.phases.length ? c.phases.map((p) => `${p.name || p.title} ${p.minutes}`).join(', ') : d.structure), phases });
    });
    for (const c of content) if (!kindOf(c)) out.push({ id: c.id, kind: null, title: c.title || c.id, minutes: Number(c.minutes) || null, structure: (c.phases || []).map((p) => `${p.name || p.title} ${p.minutes}`).join(', '), phases: [] });
    return out;
  };

  const BEH_DIMS = [
    { key: 'structure', label: 'STAR structure', two: 'The situation runs long and the result is missing or vague', four: 'Situation and task in two sentences, most of the time on actions, a clear result' },
    { key: 'ownership', label: 'Ownership', two: '“We” did everything; your own part is unclear', four: 'Your decisions and actions are explicit, including what you pushed for' },
    { key: 'decision', label: 'Decision and trade-off', two: 'No alternatives and no reasons', four: 'The options you weighed, the criteria and what you gave up' },
    { key: 'result', label: 'Measured result', two: '“It went well”', four: 'A number: latency, errors, time saved, cost or users affected' },
    { key: 'learning', label: 'Learning', two: 'Nothing would change', four: 'What you do differently now, with a later example' },
    { key: 'delivery', label: 'Delivery', two: 'Over three minutes, or recited word for word', four: 'About two minutes, calm, and checks whether to go deeper' },
  ];
  const LLD_DIMS = [
    { key: 'requirements', label: 'Requirements and scope', two: 'Starts drawing classes before agreeing on the features', four: 'Lists features, non-goals and likely extensions, and confirms them' },
    { key: 'model', label: 'Class model', two: 'A few god classes, or one class per noun with no behaviour', four: 'Entities, value objects and services with clear responsibilities and relationships' },
    { key: 'methods', label: 'Key methods and APIs', two: 'Method names without signatures or error cases', four: 'Signatures with types, validation and exceptions for the main use cases' },
    { key: 'sequence', label: 'Sequence of the main use case', two: 'Hand-waves how the objects collaborate', four: 'Walks one use case call by call, matching the class diagram' },
    { key: 'concurrency', label: 'Concurrency', two: 'Ignores shared state, or locks everything', four: 'Names the shared state and protects it with the narrowest safe mechanism' },
    { key: 'extensibility', label: 'Extensibility and patterns', two: 'Patterns named for their own sake, or one change touches many classes', four: 'A pattern chosen from the wording of a requirement, and an extension absorbed cleanly' },
    { key: 'communication', label: 'Communication', two: 'Silent, or waits for hints', four: 'Narrates the trade-offs and checks in at each step' },
  ];
  const STORIES = [
    { title: 'Ownership', prompt: 'A time you owned a problem end to end that nobody had asked you to fix: what you noticed, what you did and what changed.' },
    { title: 'Conflict', prompt: 'A time you disagreed with a teammate or a lead about a design decision: how you argued it, and how it was settled.' },
    { title: 'Failure', prompt: 'A time something you built or ran failed: what broke, how you found out, what you did in the first hour and what you changed afterwards.' },
    { title: 'Learning', prompt: 'A time you had to learn something new quickly to deliver: how you learned it and how you checked you had it right.' },
  ];
  const INTERRUPTIONS = ['Traffic is 10 times higher than you planned for.', 'The cache cluster just failed.', 'Legal says EU users’ data must stay in the EU.', 'The database primary is down.', 'A celebrity with 50 million followers just joined.'];
  const dimsFor = (kind) => (kind === 'lld' ? LLD_DIMS : kind === 'mc' ? L.dims('mc') : kind === 'behavioural' ? BEH_DIMS : kind === 'estimation' ? [{ key: 'e1', label: 'Prompt 1' }, { key: 'e2', label: 'Prompt 2' }, { key: 'e3', label: 'Prompt 3' }] : L.dims('hld'));

  // ------------------------------------------------------------------ prompts per kind
  function pickPrompts(fmt, seed, want) {
    const rand = U.rng(`mock-${fmt.id}-${seed}`);
    const used = new Set((D().mocks || []).map((x) => x.prompt));
    // The prompt asked for (?prompt=<id>) comes first, even when it was used in an earlier round.
    const first = (all, list) => { const w = want ? all.find((p) => p.id === want) : null; return w ? [w].concat(list.filter((p) => p !== w)) : list; };
    if (fmt.kind === 'hld') {
      const ps = C().prompts || [];
      const fresh = ps.filter((p) => !used.has(p.id));
      return first(ps, U.shuffle(fresh.length ? fresh : ps, rand)).map((p) => ({ id: p.id, title: p.title, html: p.prompt, focus: p.focus, sde2: p.sde2, senior: p.senior, checklist: p.checklist }));
    }
    if (fmt.kind === 'lld' || fmt.kind === 'mc') {
      const mcs = Object.values(C().lessons || {}).filter((l) => l.kind === 'mc');
      const lld = (C().prompts || []).filter((p) => (p.tags || []).includes('lld'));
      const list = mcs.map((l) => ({ id: l.id, title: l.title.replace(/^Machine coding:\s*/i, ''), html: (l.how && l.how.requirements) || l.simple, lesson: l })).concat(lld.map((p) => ({ id: p.id, title: p.title, html: p.prompt, sde2: p.sde2, senior: p.senior })));
      const fresh = list.filter((p) => !used.has(p.id));
      return first(list, U.shuffle(fresh.length ? fresh : list, rand));
    }
    if (fmt.kind === 'estimation') return U.shuffle(L.sprints(), rand).slice(0, 3).map((p) => ({ id: p.id, title: p.title, text: p.prompt, preset: p }));
    if (fmt.kind === 'behavioural') {
      const beh = ((C().interview || {}).behavioural || []).filter((s) => s && s.prompt);
      return (beh.length >= 4 ? beh.slice(0, 4) : STORIES).map((s, i) => ({ id: s.id || `story-${i + 1}`, title: s.title || STORIES[i % 4].title, text: s.prompt }));
    }
    return [];
  }
  const promptTitle = (id) => {
    const s = String(id || '');
    const p = (C().prompts || []).find((x) => x.id === s);
    if (p) return p.title;
    if (C().checkpoints[s]) return C().checkpoints[s].title;
    if (C().reviews[s]) return C().reviews[s].title;
    if (L.lesson(s)) return L.lesson(s).title;
    if (C().presets && C().presets[s]) return C().presets[s].title;
    if (C().labs[s]) return C().labs[s].title;
    // The mock widget's built-in sample prompts (used while the prompt bank is empty).
    const sp = SD.mock && typeof SD.mock.promptById === 'function' ? SD.mock.promptById(s) : null;
    if (sp && sp.title) return sp.title;
    return s || '–';
  };
  const fmtTitle = (id) => { const f = L.mockFormats().find((x) => x.id === id || x.contentId === id); return f ? f.title : id === 'checkpoint' ? 'Checkpoint practical' : id === 'miniround' ? 'Review mini-round' : id || 'Mock round'; };
  const levelName = (x) => { const l = String(x.level || 'SDE-2'); return /senior/i.test(l) ? 'senior' : /sde-?1/i.test(l) ? 'SDE-1' : 'SDE-2'; };

  // ------------------------------------------------------------------ #/interview/mock
  function history() {
    const list = (D().mocks || []).filter((x) => x && x.scores && Object.keys(x.scores).length).slice().reverse();
    if (!list.length) return SD.ui.empty({ title: 'No scored rounds yet', body: 'Finish a round and score it with the rubric: the history and the level each round suggests appear here and on Progress.', compact: true });
    return SD.ui.table({
      caption: 'Mock history', cls: 'mock-history', maxHeight: '520px',
      columns: [
        { label: 'Date', render: (x) => L.day(x.finishedAt || x.startedAt) },
        { label: 'Format', render: (x) => fmtTitle(x.format) },
        { label: 'Prompt', render: (x) => promptTitle(x.prompt) },
        { label: 'Mean', align: 'right', render: (x) => { const v = Object.values(x.scores).map(Number); return U.fmtNum(U.sum(v) / v.length, 2); } },
        { label: 'Lowest', align: 'right', render: (x) => String(Math.min(...Object.values(x.scores).map(Number))) },
        { label: 'Suggests', render: (x) => { const v = Object.values(x.scores).map(Number); const hire = U.sum(v) / v.length >= 3 && Math.min(...v) > 1; return SD.ui.badge(hire ? `Hire signal at ${levelName(x)}` : `Not yet at ${levelName(x)}`, hire ? 'ok' : 'warn', { icon: hire ? 'check' : 'alert' }); } },
      ], rows: list,
    });
  }
  function renderHome(rootEl) {
    const fmts = L.mockFormats();
    const act = D().mockActive;
    const widget = SD.widgets.has('mock');
    const actFmt = act ? fmts.find((f) => f.id === act.format || f.contentId === act.format) : null;
    // Both kinds of round resume on their own format's page (the mock widget continues its round there).
    const resumeHref = act ? `#/interview/mock/${encodeURIComponent(act.format || 'hld-sde2')}` : '';
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Mock rounds' }], eyebrow: 'Interview', title: 'Mock interview rounds', testid: 'mock-head',
      lead: 'Timed rounds in the formats product companies use, on prompts you have not seen. Score yourself with the rubric afterwards: a mean of 3 or more with no 1 suggests a hire at that level.',
    })}${L.interviewNav('mock')}
      ${act ? html`<div class="card card-blue mock-resume" data-testid="mock-resume"><p>${icon('timer', { size: 18 })}<span>A round is in progress${actFmt ? `: ${actFmt.title}` : ''}${act.startedAt ? `, started ${U.fmtRelDay(act.startedAt)} at ${U.fmtTime(act.startedAt)}` : ''}.</span></p>
        <div class="btn-row">${SD.ui.button({ label: 'Resume the round', href: resumeHref, kind: 'primary', size: 'sm', icon: 'play', testid: 'mock-resume-btn' })}${SD.ui.button({ label: 'Discard it', kind: 'ghost', size: 'sm', act: 'm-discard', testid: 'mock-discard-btn' })}</div></div>` : ''}
      <section class="card" aria-labelledby="fmt-h"><h2 class="card-title" id="fmt-h">${icon('list', { size: 20 })}Formats</h2>
        ${SD.ui.table({ caption: 'Mock formats', columns: [{ label: 'Format', render: (f) => html`<strong>${f.title}</strong>` }, { label: 'Length', render: (f) => (f.minutes ? `${f.minutes} min` : '–') }, { label: 'Structure', render: (f) => f.structure || '' }], rows: fmts })}</section>
      <div class="mock-grid">${fmts.filter((f) => f.kind).map((f) => html`<article class="card mock-card" data-testid="mock-card"><div class="hub-card-head"><span class="hub-icon">${icon(f.kind === 'hld' ? 'layers' : f.kind === 'lld' ? 'code' : f.kind === 'mc' ? 'terminal' : f.kind === 'estimation' ? 'bolt' : 'interview', { size: 20 })}</span>
          <div><h3 class="hub-title">${f.title}</h3><p class="hub-sub">${f.minutes} minutes${f.kind === 'hld' && widget ? ' · phased clock, canvas and rubric' : ''}</p></div></div>
          <p class="hub-text">${f.structure}</p><div class="hub-foot">${SD.ui.button({ label: 'Start', href: `#/interview/mock/${f.id}`, kind: 'secondary', size: 'sm', icon: 'play', testid: `mock-start-${f.id}` })}</div></article>`)}</div>
      <section class="card" aria-labelledby="hist-h"><div class="card-head"><h2 class="card-title" id="hist-h">${icon('trophy', { size: 20 })}History</h2>${SD.ui.button({ label: 'Readiness on Progress', href: '#/progress', kind: 'ghost', size: 'sm', iconRight: 'chevron' })}</div>${history()}</section>
      <p class="field-hint mock-note">${icon('info', { size: 14 })} Rules differ between companies and rounds, including whether AI tools are allowed. Confirm each round's format with your recruiter; see <a href="#/interview/companies">Company formats</a>.</p>`);
    const onClick = async (e) => {
      if (!e.target.closest('[data-act="m-discard"]')) return;
      const byWidget = !!(act && act.by === 'widget');
      if (!(await SD.ui.confirm(byWidget ? 'The round in progress is dropped; your drawing stays in your canvases.' : 'The round in progress is dropped; your notes stay on the Notes page.', { title: 'Discard the round?', ok: 'Discard' }))) return;
      // A round of the mock widget is dropped through its own API; a round run by this screen is cleared here.
      if (byWidget && SD.mock && typeof SD.mock.discard === 'function') SD.mock.discard();
      else SD.store.update((d) => { d.mockActive = null; }, { mock: 'discard' });
      SD.router.refresh();
    };
    rootEl.addEventListener('click', onClick);
    return () => rootEl.removeEventListener('click', onClick);
  }

  // ------------------------------------------------------------------ one round
  function renderRound(rootEl, fmt, opts) {
    const want = (opts && opts.prompt) || null;
    if (fmt.kind === 'hld' && SD.widgets.has('mock')) {
      rootEl.innerHTML = String(html`${SD.ui.pageHead({ crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Mock rounds', href: '#/interview/mock' }, { label: fmt.title }], eyebrow: `${fmt.minutes} minutes`, title: fmt.title, lead: fmt.structure, testid: 'round-head' })}
        <section class="card mock-stage"><div data-mock-mount></div></section>`);
      const cfg = { format: fmt.contentId || fmt.id, level: fmt.level };
      if (want) cfg.prompt = want;
      const w = SD.widgets.mount(rootEl.querySelector('[data-mock-mount]'), 'mock', cfg, { frame: false });
      return () => w.destroy();
    }
    const act = D().mockActive && D().mockActive.by === 'screens' && D().mockActive.format === fmt.id ? D().mockActive : null;
    const seed = act ? act.seed : `${U.todayISO()}-${(D().mocks || []).length}`;
    const prompts = pickPrompts(fmt, seed, act ? null : want);
    let idx = act ? Math.max(0, prompts.findIndex((p) => p.id === act.prompt)) : 0;
    if (!prompts.length) {
      return L.missing(rootEl, { crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Mock rounds', href: '#/interview/mock' }, { label: fmt.title }], title: fmt.title, emptyTitle: 'No prompts for this format in this build',
        body: fmt.kind === 'hld' ? `HLD rounds use the prompt bank. ${L.srcNote('src/content/interview/prompts*.yaml')}` : fmt.kind === 'estimation' ? 'Estimation lightning uses the sprint presets.' : 'LLD and machine-coding rounds use the machine-coding problems of modules 9 and 10.', action: SD.ui.button({ label: 'Back to mock rounds', href: '#/interview/mock', kind: 'primary' }) });
    }
    const multi = fmt.kind === 'estimation' || fmt.kind === 'behavioural';
    const dims = dimsFor(fmt.kind);
    const R = act || { by: 'screens', format: fmt.id, seed, prompt: prompts[idx].id, startedAt: null, interruption: null, interruptAt: null };
    if (fmt.kind === 'hld' && !R.interruption) {
      const rand = U.rng(`int-${seed}`);
      R.interruption = INTERRUPTIONS[Math.floor(rand() * INTERRUPTIONS.length)];
      const designStart = U.sum(fmt.phases.slice(0, 3), (p) => p.minutes);
      R.interruptAt = designStart + 2 + Math.floor(rand() * 8);
    }
    const handles = [];
    const mcRub = fmt.kind === 'mc' ? L.mcRubric({ id: `m-${R.seed}`, value: null, onChange: (v) => { R.mc = v; } }) : null;
    const cur = () => prompts[idx];
    const promptBlock = () => {
      const p = cur();
      if (fmt.kind === 'estimation') return html`<ol class="est-rounds" role="list">${prompts.map((x, i) => html`<li class="est-round card card-flat" data-est="${i}"><div class="est-round-head"><p class="est-round-title">Prompt ${i + 1}: ${x.title}</p><div data-est-timer="${i}"></div></div><p>${x.text}</p><div data-est-quiz="${i}"></div></li>`)}</ol>`;
      if (fmt.kind === 'behavioural') return html`<ol class="star-list" role="list">${prompts.map((x, i) => html`<li class="star-item"><p class="star-title">${icon('interview', { size: 16 })}${x.title}</p><p>${x.text}</p>
        <label class="visually-hidden" for="star-${i}">Your ${x.title} story</label><textarea class="textarea" id="star-${i}" rows="4" data-notes-key="mock:${R.seed}:${x.id}" placeholder="Situation · Task · Action · Result · what you learned">${D().notes[`mock:${R.seed}:${x.id}`] || ''}</textarea></li>`)}</ol>`;
      return html`<div class="mock-prompt">${p.title ? html`<p class="mock-prompt-title">${p.title}</p>` : ''}${L.prose(p.html)}${p.focus ? html`<p class="field-hint">Focus: ${raw(p.focus)}</p>` : ''}
        ${p.lesson && p.lesson.mc ? html`<div class="btn-row">${L.zipButton(`${String(p.lesson.mc.dir).replace(/\/+$/, '')}/starter`, 'Starter', { size: 'sm' })}${SD.ui.button({ label: 'The problem page', href: L.lessonHref(p.lesson.id), kind: 'ghost', size: 'sm' })}</div>` : ''}</div>`;
    };
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Mock rounds', href: '#/interview/mock' }, { label: fmt.title }],
      eyebrow: html`<span>${fmt.minutes} minutes</span><span>· ${fmt.kind === 'hld' ? `${fmt.level} bar` : 'Timed round'}</span>`, title: fmt.title, testid: 'round-head',
      lead: fmt.kind === 'hld' ? 'An unseen prompt and a phased clock. One interruption arrives during the design. Score yourself when the clock ends.' : fmt.structure,
      actions: !multi && prompts.length > 1 ? SD.ui.button({ label: 'Another prompt', icon: 'reset', kind: 'ghost', act: 'm-another', testid: 'm-another' }) : '',
    })}
      <div class="layout-2 round-layout"><div class="col-stack">
        <section class="card" aria-labelledby="m-p-h"><h2 class="card-title" id="m-p-h">${icon('pen', { size: 20 })}${multi ? 'The prompts' : 'The prompt'}</h2><div data-m-prompt>${promptBlock()}</div></section>
        ${fmt.kind === 'hld' ? html`<div class="callout callout-watch mock-int" data-m-int hidden><p class="callout-title">${icon('alert', { size: 18 })}Interruption</p><p data-m-int-text></p><p class="field-hint">Say how the design changes, then carry on.</p></div>` : ''}
        ${fmt.kind === 'hld' || fmt.kind === 'lld' ? html`<section class="card" aria-label="Your design"><div data-m-canvas></div></section>` : ''}
        ${fmt.kind === 'mc' ? html`<section class="card" aria-labelledby="m-mc-h"><h2 class="card-title" id="m-mc-h">${icon('terminal', { size: 20 })}Build and narrate</h2><p class="card-sub">Build in your IDE. Note the time each slice works and the extension you add.</p>${L.notesBox(`mock:${R.seed}:mc`, '', { title: 'Round notes', rows: 5, cls: 'card-flat' })}</section>` : ''}
        <section class="card" aria-labelledby="m-score-h" data-m-score><h2 class="card-title" id="m-score-h">${icon('star', { size: 20 })}${fmt.kind === 'estimation' ? 'Your score' : 'Score the round'}</h2>
          ${fmt.kind === 'estimation' ? html`<p class="card-sub">Scored for you: 4 within a factor of two, 2 within a factor of four, 1 further away.</p><div data-est-verdict>${L.verdictBox(L.verdict({}, dims), { level: 'SDE-2' })}</div>`
            : html`<p class="card-sub">When the clock ends, score each line honestly from 1 to 4.${fmt.kind === 'hld' ? ' Then open the model answers.' : ''}</p>
              ${mcRub ? mcRub.body : L.rubricForm({ id: `m-${R.seed}`, dims, scores: {}, levels: fmt.kind === 'hld' })}
              ${fmt.kind !== 'mc' ? html`<div data-m-verdict aria-live="polite">${L.verdictBox(L.verdict({}, dims), { level: fmt.level })}</div>` : ''}
              <div class="btn-row">${SD.ui.button({ label: 'Finish and save the round', kind: 'primary', icon: 'check', act: 'm-save', testid: 'm-save' })}<span class="muted small" data-m-saved></span></div>`}</section>
        ${fmt.kind === 'hld' ? html`<section class="card" data-m-models hidden aria-labelledby="m-mod-h"><h2 class="card-title" id="m-mod-h" tabindex="-1">${icon('check-circle', { size: 20 })}Model answers</h2><div data-m-models-body></div></section>` : ''}
      </div>
      <aside class="col-stack" aria-label="The clock"><section class="card side-card mock-clock"><h2 class="side-title">${icon('timer', { size: 16 })}The clock</h2><div data-m-timer></div>
        ${fmt.phases.length ? html`<ol class="phase-list" role="list" data-m-phases>${fmt.phases.map((p, i) => html`<li class="phase-item" data-phase="${i}"><span class="phase-item-name">${p.name}</span><span class="phase-item-min nums">${p.minutes} min</span>${p.hint ? html`<span class="phase-item-hint">${p.hint}</span>` : ''}</li>`)}</ol>` : ''}
        <p class="side-text" data-m-now aria-live="polite"></p></section></aside></div>`);

    const persist = () => {
      if (D().mockActive && D().mockActive.by !== 'screens') return;
      SD.store.update((d) => { d.mockActive = Object.assign({}, R); }, { mock: 'active' });
    };
    const timer = fmt.kind === 'estimation' ? null : L.countdown(rootEl.querySelector('[data-m-timer]'), { id: `mock-${fmt.id}-${R.seed}`, minutes: fmt.minutes, label: fmt.title });
    if (timer) handles.push(timer);
    if (fmt.kind === 'estimation') rootEl.querySelector('[data-m-timer]').innerHTML = String(html`<p class="side-text">Each prompt has its own three-minute clock.</p>`);
    if (act && act.startedAt && timer && !timer.state.started) {
      // Resume after a reload: continue from the elapsed time.
      const elapsed = Date.now() - Date.parse(act.startedAt);
      timer.state.left = Math.max(-36e5, timer.state.total - elapsed);
      timer.state.started = true;
      timer.start();
    }
    const onTimerStart = () => { if (!R.startedAt) { R.startedAt = new Date().toISOString(); persist(); } };
    const startBtn = rootEl.querySelector('[data-m-timer] [data-act="cd-toggle"]');
    if (startBtn) startBtn.addEventListener('click', onTimerStart);
    let canvas = null;
    const mountCanvas = () => {
      const host = rootEl.querySelector('[data-m-canvas]');
      if (!host) return;
      if (canvas) canvas.destroy();
      const p = cur();
      canvas = L.canvas(host, { id: `mock-${R.seed}-${p.id}`, task: { prompt: p.html, minutes: fmt.minutes, checklist: p.checklist || [], model: p.sde2 || '' }, label: 'Your design and notes' });
    };
    mountCanvas();
    handles.push({ destroy() { if (canvas) canvas.destroy(); } });
    // Phase display and the interruption
    const phaseTick = () => {
      if (!timer) return;
      const mins = timer.elapsedMs() / 60000;
      let acc = 0;
      let now = fmt.phases.length - 1;
      for (let i = 0; i < fmt.phases.length; i++) { if (mins < acc + fmt.phases[i].minutes) { now = i; break; } acc += fmt.phases[i].minutes; }
      U.$$('[data-phase]', rootEl).forEach((li, i) => { li.classList.toggle('is-now', timer.state.started && i === now); li.classList.toggle('is-past', timer.state.started && i < now); });
      const el = rootEl.querySelector('[data-m-now]');
      const p = fmt.phases[now];
      if (el && timer.state.started && p) el.textContent = `Now: ${p.name}${p.hint ? `. ${p.hint}` : ''}`;
      if (fmt.kind === 'hld' && timer.state.started && R.interruptAt != null && mins >= R.interruptAt) {
        const box = rootEl.querySelector('[data-m-int]');
        if (box && box.hidden) { box.hidden = false; box.querySelector('[data-m-int-text]').textContent = R.interruption; SD.ui.toast(`Interruption: ${R.interruption}`, 'warn'); }
      }
    };
    const tick = setInterval(phaseTick, 1000);
    phaseTick();
    handles.push({ destroy() { clearInterval(tick); if (startBtn) startBtn.removeEventListener('click', onTimerStart); } });

    // Estimation lightning: three timed estimate questions, scored automatically.
    const est = [];
    if (fmt.kind === 'estimation') {
      prompts.forEach((p, i) => {
        handles.push(L.countdown(rootEl.querySelector(`[data-est-timer="${i}"]`), { id: `mock-est-${R.seed}-${i}`, minutes: 3, label: `Prompt ${i + 1}`, compact: true }));
        const q = L.sprintQuestions(p.preset)[0];
        handles.push(L.mountQuiz(rootEl.querySelector(`[data-est-quiz="${i}"]`), [q], {
          id: `mock-est-${i}`, mode: 'list', save: false,
          onResult(qq, r) {
            const ratio = r.ratio || 0;
            est[i] = r.ok ? 4 : ratio && ratio >= 0.25 && ratio <= 4 ? 2 : 1;
            const scores = {};
            est.forEach((v, k) => { if (v) scores[`e${k + 1}`] = v; });
            rootEl.querySelector('[data-est-verdict]').innerHTML = String(L.verdictBox(L.verdict(scores, dims), { level: 'SDE-2' }));
            if (Object.keys(scores).length === 3) save(scores);
          },
        }));
      });
    }

    const verdictNow = () => {
      if (fmt.kind === 'mc' || fmt.kind === 'estimation') return null;
      const r = L.readRubric(rootEl, `m-${R.seed}`, dims);
      rootEl.querySelector('[data-m-verdict]').innerHTML = String(L.verdictBox(L.verdict(r.scores, dims), { level: fmt.level }));
      return r.scores;
    };
    let saved = false;
    function save(scores) {
      if (saved) return;
      saved = true;
      const p = cur();
      SD.store.update((d) => {
        d.mocks.push({ id: U.uid('mock'), prompt: multi ? prompts.map((x) => x.id).join(',') : p.id, format: fmt.id, startedAt: R.startedAt || L.nowISO(), finishedAt: L.nowISO(),
          elapsed: timer ? Math.round(timer.elapsedMs() / 1000) : null, interruption: R.interruption || null, scores, level: fmt.level,
          conditions: mcRub ? { safe: rootEl.querySelector('[data-cond="safe"]').checked ? 1 : 0, ext: rootEl.querySelector('[data-cond="ext"]').checked ? 1 : 0 } : undefined, canvas: fmt.kind === 'hld' || fmt.kind === 'lld' ? `mock-${R.seed}-${p.id}` : null });
        if (d.mocks.length > 60) d.mocks.splice(0, d.mocks.length - 60);
        if (d.mockActive && d.mockActive.by === 'screens') d.mockActive = null;
      }, { mock: fmt.id });
      const s = rootEl.querySelector('[data-m-saved]');
      if (s) s.textContent = 'Saved to your history.';
      SD.ui.toast('Round saved to your mock history.', 'ok');
      if (fmt.kind === 'hld') showModels();
    }
    function showModels() {
      const p = cur();
      const box = rootEl.querySelector('[data-m-models]');
      if (!box) return;
      box.hidden = false;
      rootEl.querySelector('[data-m-models-body]').innerHTML = String(p.sde2 || p.senior ? SD.ui.tabs({ id: `m-models-${R.seed}`, label: 'Model answers', tabs: [{ id: 'sde2', label: 'SDE-2', html: String(L.prose(p.sde2)) }, { id: 'senior', label: 'Senior', html: String(L.prose(p.senior)) }] }) : html`<p class="muted">This prompt has no model answers in this build.</p>`);
      SD.embeds.hydrate(box);
      box.querySelector('h2').focus();
    }
    const onChange = (e) => { if (e.target.closest('[data-rubric]')) verdictNow(); };
    const onClick = async (e) => {
      const b = e.target.closest('[data-act="m-another"], [data-act="m-save"]');
      if (!b) return;
      if (b.dataset.act === 'm-another') {
        idx = (idx + 1) % prompts.length;
        R.prompt = cur().id;
        rootEl.querySelector('[data-m-prompt]').innerHTML = String(promptBlock());
        SD.embeds.hydrate(rootEl.querySelector('[data-m-prompt]'));
        mountCanvas();
        if (R.startedAt) persist();
      } else {
        let scores;
        if (fmt.kind === 'mc') {
          const r = L.readRubric(rootEl, `m-${R.seed}`, dims);
          scores = r.scores;
        } else scores = verdictNow();
        const v = L.verdict(scores, dims);
        if (!v.complete) { SD.ui.toast(`Score all ${dims.length} lines first (${v.n} done).`, 'warn'); return; }
        save(scores);
      }
    };
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('click', onClick);
    const offNotes = L.wireNotes(rootEl);
    if (mcRub) mcRub.mount(rootEl, handles);
    return () => { offNotes(); rootEl.removeEventListener('change', onChange); rootEl.removeEventListener('click', onClick); for (const h of handles) { try { h.destroy(); } catch (err) { console.error(err); } } };
  }

  SD.router.register('interview/mock', (rootEl, args, ctx) => {
    if (!args[0]) return renderHome(rootEl);
    let f = L.mockFormats().find((x) => x.id === args[0] || x.contentId === args[0]);
    // The mock widget names its round's format by the widget's own id, which this list may not know: resume it on
    // the HLD page of the same level (the widget continues the round in progress whatever it is mounted with).
    const wa = SD.mock && typeof SD.mock.active === 'function' ? SD.mock.active() : null;
    if ((!f || !f.kind) && wa && String(wa.format) === args[0] && SD.widgets.has('mock')) f = L.mockFormats().find((x) => x.id === (/senior/i.test(String(wa.level || wa.format)) ? 'hld-senior' : 'hld-sde2'));
    if (!f || !f.kind) return L.missing(rootEl, { crumbs: [{ label: 'Interview', href: '#/interview' }, { label: 'Mock rounds', href: '#/interview/mock' }, { label: args[0] }], title: 'Format not found', emptyTitle: `“${args[0]}” is not a mock format`, action: SD.ui.button({ label: 'Mock rounds', href: '#/interview/mock', kind: 'primary' }) });
    // ?prompt=<id> (the prompt bank's "Run it as a timed mock") starts the round on that prompt.
    return renderRound(rootEl, f, { prompt: (ctx && ctx.query && ctx.query.prompt) || null });
  }, { title: (args) => (args[0] ? fmtTitle(args[0]) : 'Mock interview rounds'), nav: 'interview' });
  L.promptTitle = promptTitle;
  L.fmtTitle = fmtTitle;
})(typeof window !== 'undefined' ? window : globalThis);
