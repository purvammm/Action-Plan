/* #/practice — the hub: due flashcards, this week's mixed quiz, module quizzes, labs, scenario drills, simulators,
   estimation sprints and saved design canvases. #/practice/cards — a full review session (Again/Hard/Good/Easy), the
   Leitner schedule explained and "add your own card". #/practice/weekly — this week's mixed quiz (ARCHITECTURE §5).
   #/practice/sprints[/<id>] — the estimation sprint presets (sprint-01 … sprint-10) as estimate tasks. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const C = () => SD.C;
  const D = () => SD.store.data;

  const hubCard = (o) => html`<section class="card hub-card${o.cls ? ' ' + o.cls : ''}" aria-labelledby="${o.id}-h" data-testid="${o.id}">
    <div class="hub-card-head"><span class="hub-icon">${icon(o.icon, { size: 20 })}</span><div><h2 class="hub-title" id="${o.id}-h">${o.href ? html`<a href="${o.href}">${o.title}</a>` : o.title}</h2>${o.sub ? html`<p class="hub-sub">${o.sub}</p>` : ''}</div>${o.badge || ''}</div>
    ${o.body || ''}${o.action ? html`<div class="hub-foot">${o.action}</div>` : ''}</section>`;
  L.SIMS = [
    { name: 'estimator', title: 'Estimation calculator', label: 'Real arithmetic', icon: 'bolt', text: 'Users, actions, the peak factor, sizes, replication and retention in; QPS, storage by year, bandwidth, cache memory, servers and a monthly cost in rupees out, each with its formula. Commit your own estimate first, then see the factor-of-two band and the input that moved the result most.' },
    { name: 'latency', title: 'Request-path latency waterfall', label: 'Simulated', icon: 'clock', text: 'DNS, TCP, TLS, the load balancer, the service, the cache and the database on one timeline, with switches for the HTTP version, connection reuse, 0-RTT, a cache hit and the region. Predict p50 and p99 first; the result names the hop that dominates.' },
    { name: 'lb-sim', title: 'Load-balancer simulator', label: 'Simulated', icon: 'network', text: 'Requests arrive over three to eight servers of different speeds under round robin, weighted, least connections, power of two choices or consistent hashing, with health checks. Kill or slow a server, predict errors and p99, then watch the queue on every server.' },
    { name: 'cache-sim', title: 'Cache simulator', label: 'Real algorithms on seeded streams', icon: 'database', text: 'Uniform, Zipf, one-hot-key and scan streams against LRU, LFU and W-TinyLFU, with TTLs and jitter. Flush the cache to provoke a stampede, with or without request coalescing, and watch the hit ratio, the database load and the evictions.' },
    { name: 'ring', title: 'Consistent-hashing ring', label: 'Real algorithm', icon: 'circle', text: 'Add and remove nodes, change virtual nodes and replication, and see ownership arcs, moved keys and load imbalance next to modulo and rendezvous hashing. Predict the share of keys that moves before you change anything.' },
    { name: 'quorum', title: 'Quorum simulator', label: 'Simulated', icon: 'layers', text: 'N replicas with adjustable R and W, latency, failures, partitions and clock skew, replaying writes and reads. Stale reads, lost updates under last-writer-wins, hinted handoff and read repair are highlighted; predict for each read whether it can be stale.' },
    { name: 'shards', title: 'Shard hot-spot visualiser', label: 'Simulated', icon: 'server', text: 'A partitioning scheme (range, hash, compound key, write sharding with suffixes) under a traffic pattern such as a celebrity account or a flash-sale train. See the load per shard and the hottest shard, pick a fix and see what rebalancing moves.' },
    { name: 'rate-limiter', title: 'Rate-limiter visualiser', label: 'Real algorithms', icon: 'timer', text: 'One request trace against token bucket, leaky bucket, fixed window, sliding log and sliding window counter: allowed and rejected requests on a timeline, bursts at window edges, memory per key and the error of the approximation. Set limits that meet a stated policy.' },
  ];

  // ------------------------------------------------------------------ helpers shared with sprints
  const UNIT = { qps: 'QPS', bytes: 'bytes', Bps: 'bytes a second', gb: 'GB', inr: '₹ a month', servers: 'servers', count: '', ratio: '' };
  /** The estimate questions of a sprint preset (one per `ask`). */
  L.sprintQuestions = function (p) {
    const E = root.SDEstimator;
    const outs = new Map(((E && E.outputs) || []).map((x) => [x.name, x]));
    return (Array.isArray(p.ask) ? p.ask : [p.ask]).filter(Boolean).map((ask) => {
      const o = outs.get(ask) || { label: ask, unit: '' };
      return { id: ask, type: 'estimate', q: `<p>Estimate: <strong>${U.esc(o.label)}</strong></p>`, preset: p.id, ask, unit: UNIT[o.unit] != null ? UNIT[o.unit] : '', why: '<p>The model value comes from the estimator with the preset\'s inputs (real arithmetic). Within a factor of two counts.</p>' };
    });
  };
  const sprints = () => Object.values(C().presets || {}).filter((p) => /^sprint-\d+$/.test(p.id) && p.prompt && p.ask).sort((a, b) => a.id.localeCompare(b.id));
  L.sprints = sprints;

  // ------------------------------------------------------------------ #/practice
  function renderHub(rootEl) {
    const st = SD.srs.stats();
    const due = SD.srs.due().length;
    const w = SD.plan.weeklyQuiz();
    const wDone = SD.quiz.latest(w.id);
    const mods = (C().modules || []).filter((m) => (m.quiz || []).length);
    const labIds = U.uniq((C().modules || []).map((m) => m.lab).filter(Boolean).concat(Object.keys(C().labs || {})));
    const drills = C().drills || [];
    const sp = sprints();
    const canv = L.canvasList();
    const ret = st.retention && st.retention.rate;
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      eyebrow: 'Practice', title: 'Practice', testid: 'practice-head',
      lead: 'Retrieval, spacing and timed rounds: flashcards on the Leitner schedule, mixed quizzes, labs, drills, simulators and the design canvas.',
      actions: due ? SD.ui.button({ label: `Review ${U.plural(due, 'due card')}`, href: '#/practice/cards', kind: 'primary', icon: 'cards' }) : SD.ui.button({ label: 'This week’s mixed quiz', href: '#/practice/weekly', kind: 'primary', icon: 'practice' }),
    })}
      <div class="stats practice-stats">
        ${SD.ui.statTile({ label: 'Due today', value: String(due), sub: `${U.plural(st.total, 'card')} in your deck`, icon: 'cards', tone: 'blue', href: '#/practice/cards' })}
        ${SD.ui.statTile({ label: 'Retention', value: ret == null ? '–' : L.pct(ret), sub: ret == null ? 'Shows after reviews at box 2+' : 'Good or Easy, last 30 days', icon: 'check-circle', tone: 'ok' })}
        ${SD.ui.statTile({ label: 'Weekly quiz', value: wDone ? `${U.fmtNum(wDone.score, 1)}/${wDone.total}` : w.questions.length ? 'Not taken' : '–', sub: `Week ${U.isoWeek(U.todayISO()).week}`, icon: 'practice', href: '#/practice/weekly' })}
        ${SD.ui.statTile({ label: 'Mock rounds', value: String((D().mocks || []).filter((x) => x.scores).length), sub: 'Scored with the rubric', icon: 'interview', href: '#/interview/mock' })}
      </div>
      <div class="hub-grid">
        ${hubCard({ id: 'hub-cards', icon: 'cards', title: 'Flashcards', href: '#/practice/cards', sub: due ? `${U.plural(due, 'card')} due now.` : 'Nothing is due right now.',
          body: html`<p class="hub-text">Cards join the deck when you mark a lesson complete, when you turn a wrong quiz answer into a card, and when you add your own. Boxes 0 to 4 come back after 1, 3, 7, 16 and 35 days.</p>${boxBars(st)}`,
          action: SD.ui.button({ label: due ? 'Review now' : 'Open flashcards', href: '#/practice/cards', kind: due ? 'primary' : 'secondary', size: 'sm' }) })}
        ${hubCard({ id: 'hub-weekly', icon: 'layers', title: 'This week’s mixed quiz', href: '#/practice/weekly', sub: w.questions.length ? `${U.plural(w.questions.length, 'question')} from ${w.modules.length === 1 ? `module ${(L.module(w.modules[0]) || {}).num}` : U.plural(w.modules.length, 'module')}` : 'Starts once you begin a module',
          body: html`<p class="hub-text">Interleaving earlier modules is harder than repeating the last one, and that is why it works. A new set every week.</p>${wDone ? html`<p class="hub-text">${SD.ui.badge(`Done: ${U.fmtNum(wDone.score, 1)} of ${wDone.total}`, 'ok', { icon: 'check' })}</p>` : ''}`,
          action: SD.ui.button({ label: wDone ? 'Take it again' : 'Start the quiz', href: '#/practice/weekly', kind: 'secondary', size: 'sm' }) })}
        ${hubCard({ id: 'hub-quizzes', icon: 'practice', title: 'Module quizzes', sub: `${U.plural(mods.length, 'module')} with a quiz`,
          body: mods.length ? html`<ul class="hub-list" role="list">${mods.map((m) => { const b = L.bestScore(`${m.id}-quiz`); return html`<li><a href="#/quiz/${m.id}-quiz"><span class="hub-num">${m.num}</span><span class="hub-name">${m.short || m.title}</span></a><span class="hub-meta">${b == null ? 'Not taken' : `Best ${L.pct(b)}`}</span></li>`; })}</ul>` : html`<p class="hub-text">No module quizzes in this build.</p>` })}
        ${hubCard({ id: 'hub-labs', icon: 'terminal', title: 'Labs', sub: 'Hands-on, on your own machine',
          body: labIds.length ? html`<ul class="hub-list" role="list">${labIds.map((id) => { const lab = C().labs[id]; const m = L.module(lab ? lab.module : id.slice(0, 3)); const stt = L.itemStatus(id); return html`<li>${lab ? html`<a href="#/lab/${id}"><span class="hub-num">${m ? m.num : ''}</span><span class="hub-name">${lab.title.replace(/^Lab:\s*/, '')}</span></a>` : html`<span class="hub-off"><span class="hub-num">${m ? m.num : ''}</span><span class="hub-name">Module ${m ? m.num : ''} lab</span></span>`}<span class="hub-meta">${lab ? L.STATUS[stt].label : 'Not in this build'}</span></li>`; })}</ul>` : html`<p class="hub-text">No labs in this build.</p>` })}
        ${hubCard({ id: 'hub-drills', icon: 'alert', title: 'Scenario drills', href: '#/practice/drills', sub: drills.length ? `${U.plural(drills.length, 'drill')}, 10 to 15 minutes each` : 'Troubleshooting under a timer',
          body: drills.length ? html`<ul class="hub-list" role="list">${drills.slice(0, 5).map((d) => html`<li><a href="#/practice/drills/${d.id}"><span class="hub-name">${d.title}</span></a><span class="hub-meta">${d.minutes || 12} min</span></li>`)}</ul>` : html`<p class="hub-text">No drills in this build.</p>`,
          action: drills.length ? SD.ui.button({ label: 'All drills', href: '#/practice/drills', kind: 'secondary', size: 'sm' }) : '' })}
        ${hubCard({ id: 'hub-sims', icon: 'bolt', title: 'Simulators', href: '#/sim', sub: `${L.SIMS.filter((s) => SD.widgets.has(s.name)).length} of ${L.SIMS.length} in this build`,
          body: html`<ul class="hub-list" role="list">${L.SIMS.map((s) => html`<li><a href="#/sim/${s.name}"><span class="hub-name">${s.title}</span></a><span class="hub-meta">${SD.widgets.has(s.name) ? s.label : 'Not in this build'}</span></li>`)}</ul>` })}
        ${hubCard({ id: 'hub-sprints', icon: 'timer', title: 'Estimation sprints', href: '#/practice/sprints', sub: sp.length ? `${U.plural(sp.length, 'prompt')}, five minutes each` : 'No sprint presets in this build',
          body: html`<p class="hub-text">Estimate peak QPS, storage, bandwidth, servers and cost within a factor of two of the model, against the clock.</p>`,
          action: sp.length ? SD.ui.button({ label: 'Start a sprint', href: '#/practice/sprints', kind: 'secondary', size: 'sm' }) : '' })}
        ${hubCard({ id: 'hub-canvas', icon: 'pen', title: 'Design canvases', href: '#/canvas', sub: canv.length ? `${U.plural(canv.length, 'saved canvas', 'saved canvases')}` : 'Your timed designs are saved here',
          body: canv.length ? html`<ul class="hub-list" role="list">${canv.slice(0, 4).map((c) => html`<li><a href="#/canvas/${encodeURIComponent(c.id)}"><span class="hub-name">${c.title}</span></a><span class="hub-meta">${c.committed ? 'Committed' : 'Draft'}</span></li>`)}</ul>` : html`<p class="hub-text">Design tasks in walkthroughs, reviews and checkpoints save their canvas here.</p>`,
          action: SD.ui.button({ label: 'Open the canvases', href: '#/canvas', kind: 'secondary', size: 'sm' }) })}
        ${hubCard({ id: 'hub-mock', icon: 'interview', title: 'Mock interview rounds', href: '#/interview/mock', sub: 'HLD, LLD, machine coding, estimation and behavioural',
          body: html`<p class="hub-text">Timed rounds on unseen prompts, then self-scoring with the level rubric.</p>`,
          action: SD.ui.button({ label: 'Start a mock round', href: '#/interview/mock', kind: 'secondary', size: 'sm' }) })}
      </div>`);
    SD.layout.tocFrom(rootEl, '.hub-card h2');
    return null;
  }
  function boxBars(st) {
    const max = Math.max(1, ...st.byBox);
    return html`<div class="boxbars" role="img" aria-label="${`Cards per box: ${st.byBox.map((n, i) => `box ${i}: ${n}`).join(', ')}`}">${st.byBox.map((n, i) => html`<div class="boxbar"><span class="boxbar-fill" style="height:${Math.round((n / max) * 100)}%"></span><span class="boxbar-n nums">${n}</span><span class="boxbar-l">Box ${i}<br><span class="muted">${SD.srs.INTERVALS[i]} d</span></span></div>`)}</div>`;
  }
  L.boxBars = boxBars;

  // ------------------------------------------------------------------ #/practice/cards
  function renderCards(rootEl) {
    let review = null;
    const paint = () => {
      const st = SD.srs.stats();
      const due = SD.srs.due();
      const mine = (D().userCards || []).slice().reverse();
      rootEl.innerHTML = String(html`${SD.ui.pageHead({
        crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Flashcards' }], eyebrow: 'Practice', title: 'Flashcards', testid: 'cards-head',
        lead: due.length ? `${U.plural(due.length, 'card')} due. Show the answer, then rate how well you remembered it: Again, Hard, Good or Easy (keys 1 to 4).` : 'Nothing is due right now. Add your own cards below, or come back tomorrow.',
      })}
        <div class="layout-2 cards-layout">
          <div class="col-stack">
            <section class="card" aria-labelledby="rev-h"><div class="card-head"><h2 class="card-title" id="rev-h">${icon('cards', { size: 20 })}Review session</h2><span class="muted small">${U.plural(due.length, 'card')} due</span></div><div data-srs-host></div></section>
            <section class="card" aria-labelledby="add-h" id="add-card"><h2 class="card-title" id="add-h">${icon('plus', { size: 20 })}Add your own card</h2>
              <form class="add-card" data-add-card novalidate>
                <div class="form-grid">${SD.ui.field({ id: 'uc-front', label: 'Front (the question)', type: 'textarea', rows: 3, attrs: { maxlength: 400, 'data-testid': 'uc-front' } })}${SD.ui.field({ id: 'uc-back', label: 'Back (the answer)', type: 'textarea', rows: 3, attrs: { maxlength: 800, 'data-testid': 'uc-back' } })}</div>
                <div class="btn-row"><button type="submit" class="btn btn-primary" data-testid="uc-add">${icon('plus', { size: 18 })}<span class="btn-label">Add the card</span></button><span class="q-msg" role="status"></span></div></form>
              ${mine.length ? html`<h3 class="h-sub">Your cards (${mine.length})</h3><ul class="ucards" role="list">${mine.map((c) => html`<li class="ucard"><div class="ucard-text"><p class="ucard-front">${c.front}</p><p class="ucard-back">${c.back}</p><p class="ucard-meta">${String(c.source || '').startsWith('quiz:') ? 'From a quiz' : String(c.source || '').startsWith('iq:') ? 'From the question bank' : 'Your card'} · added ${L.day(c.createdAt)}${D().cards[c.id] ? ` · box ${D().cards[c.id].box}, due ${U.fmtRelDay(D().cards[c.id].due)}` : ''}</p></div>
                ${SD.ui.button({ label: `Delete the card “${c.front.slice(0, 40)}”`, iconOnly: true, icon: 'trash', kind: 'ghost', size: 'sm', act: 'uc-del', attrs: { 'data-id': c.id } })}</li>`)}</ul>` : ''}</section>
          </div>
          <aside class="col-stack" aria-label="Deck and schedule">
            <section class="card side-card" aria-labelledby="deck-h"><h2 class="side-title" id="deck-h">${icon('progress', { size: 16 })}Your deck</h2>
              <p class="side-value"><span class="nums">${st.total}</span> ${st.total === 1 ? 'card' : 'cards'}</p><p class="side-text">${st.due} due · ${st.learned} in box 2 or higher · ${st.reviewedToday} reviewed today</p>${boxBars(st)}
              <p class="side-text">Retention: <strong>${st.retention.rate == null ? '–' : L.pct(st.retention.rate)}</strong>${st.retention.n ? ` over ${U.plural(st.retention.n, 'review')}` : ''} (Good or Easy on cards in box 2 or higher, last 30 days).</p></section>
            <section class="card side-card leitner" aria-labelledby="lt-h"><h2 class="side-title" id="lt-h">${icon('info', { size: 16 })}How the schedule works</h2>
              <p class="side-text">Leitner boxes: a new card starts in box 0 and is due tomorrow. Each box waits longer before the card returns:</p>
              <table class="lt-table"><caption class="visually-hidden">Leitner intervals</caption><thead><tr>${SD.srs.INTERVALS.map((d, i) => html`<th scope="col">Box ${i}</th>`)}</tr></thead><tbody><tr>${SD.srs.INTERVALS.map((d) => html`<td>${d} ${d === 1 ? 'day' : 'days'}</td>`)}</tr></tbody></table>
              <dl class="lt-rules"><div><dt>Again</dt><dd>Back to box 0, due tomorrow; counts a lapse.</dd></div><div><dt>Hard</dt><dd>Same box, due after half its interval (at least a day).</dd></div><div><dt>Good</dt><dd>Up one box, due after that box's interval.</dd></div><div><dt>Easy</dt><dd>Up two boxes. Box 4 repeats every 35 days.</dd></div></dl>
              <p class="side-text">Rate honestly: a card you rate Good but forgot comes back too late.</p></section>
          </aside></div>`);
      review = SD.srs.review(rootEl.querySelector('[data-srs-host]'), { limit: 60, onDone: () => {} });
    };
    paint();
    const onSubmit = (e) => {
      if (!e.target.matches('[data-add-card]')) return;
      e.preventDefault();
      const f = e.target;
      const front = f.querySelector('#uc-front').value.trim();
      const back = f.querySelector('#uc-back').value.trim();
      const msg = f.querySelector('.q-msg');
      if (!front || !back) { msg.textContent = 'Write both sides of the card.'; msg.classList.add('is-warn'); (front ? f.querySelector('#uc-back') : f.querySelector('#uc-front')).focus(); return; }
      SD.srs.addUser({ front, back, source: 'me' });
      SD.ui.toast('Card added. It is due tomorrow.', 'ok');
      if (review) review.destroy();
      paint();
      const ff = rootEl.querySelector('#uc-front');
      if (ff) ff.focus();
    };
    const onClick = async (e) => {
      const b = e.target.closest('[data-act="uc-del"]');
      if (!b) return;
      const ok = await SD.ui.confirm('The card and its review history are removed from your deck.', { title: 'Delete this card?', ok: 'Delete', danger: true });
      if (!ok) return;
      SD.srs.removeUser(b.dataset.id);
      if (review) review.destroy();
      paint();
      SD.ui.toast('Card deleted.', 'neutral');
    };
    rootEl.addEventListener('submit', onSubmit);
    rootEl.addEventListener('click', onClick);
    return () => { if (review) review.destroy(); rootEl.removeEventListener('submit', onSubmit); rootEl.removeEventListener('click', onClick); };
  }

  // ------------------------------------------------------------------ #/practice/weekly
  function renderWeekly(rootEl) {
    const w = SD.plan.weeklyQuiz();
    const wk = U.isoWeek(U.todayISO());
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Weekly mixed quiz' }], eyebrow: `Week ${wk.week} of ${wk.year}`, title: 'This week’s mixed quiz', testid: 'weekly-head',
      lead: 'Ten questions interleaved across the modules you have started, chosen by the week number: everyone gets the same set this week, and a new set next week.',
      meta: w.modules.length ? html`<span class="page-meta-item">${icon('layers', { size: 16 })}From ${w.modules.map((id) => { const m = L.module(id); return m ? `module ${m.num}` : id; }).join(', ')}</span>` : '',
    })}
      <section class="card">${L.lastAttemptLine(w.id)}<div data-quiz-host="weekly"></div></section>`);
    const host = rootEl.querySelector('[data-quiz-host="weekly"]');
    if (!w.questions.length) { host.innerHTML = String(SD.ui.empty({ title: 'No questions yet', body: 'The weekly quiz draws on the quizzes of modules you have started. Start a lesson or a module quiz first.', action: SD.ui.button({ label: 'Open Learn', href: '#/learn', kind: 'primary' }) })); return null; }
    const h = L.mountQuiz(host, w.questions, { id: w.id, mode: 'quiz', doneHref: '#/practice', doneLabel: 'Back to Practice' });
    return () => h.destroy();
  }

  // ------------------------------------------------------------------ #/practice/sprints[/<id>]
  function renderSprints(rootEl, args) {
    const list = sprints();
    const id = args[0];
    if (!id) {
      rootEl.innerHTML = String(html`${SD.ui.pageHead({
        crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Estimation sprints' }], eyebrow: 'Practice', title: 'Estimation sprints', testid: 'sprints-head',
        lead: 'Five minutes a prompt: estimate the numbers that drive a design, then compare with the estimator (real arithmetic). Within a factor of two counts, which is what interviewers expect.',
      })}
        ${list.length ? html`<ol class="sprint-list" role="list">${list.map((p, i) => {
          const a = SD.quiz.latest(p.id);
          return html`<li class="card sprint-row" data-testid="sprint-row"><span class="sprint-num" aria-hidden="true">${i + 1}</span><div class="sprint-main"><h2 class="sprint-title"><a href="#/practice/sprints/${p.id}">${p.title || p.id}</a></h2><p class="sprint-prompt">${p.prompt}</p>
            <p class="muted small">${U.plural(L.sprintQuestions(p).length, 'number')} to estimate${a ? ` · last: ${U.fmtNum(a.score, 1)} of ${a.total}` : ''}</p></div>${SD.ui.button({ label: a ? 'Again' : 'Start', href: `#/practice/sprints/${p.id}`, kind: a ? 'ghost' : 'secondary', size: 'sm', iconRight: 'arrow-right' })}</li>`;
        })}</ol>` : html`<div class="card">${SD.ui.empty({ title: 'No sprint presets in this build', body: L.srcNote('src/content/presets.yaml (sprint-01 to sprint-10)') })}</div>`}`);
      return null;
    }
    const p = list.find((x) => x.id === id);
    if (!p) return L.missing(rootEl, { crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Estimation sprints', href: '#/practice/sprints' }, { label: id }], title: 'Sprint not found', emptyTitle: `“${id}” is not a sprint preset`, action: SD.ui.button({ label: 'All sprints', href: '#/practice/sprints', kind: 'primary' }) });
    const i = list.indexOf(p);
    const next = list[i + 1];
    const qs = L.sprintQuestions(p);
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Estimation sprints', href: '#/practice/sprints' }, { label: `Sprint ${i + 1}` }], eyebrow: `Sprint ${i + 1} of ${list.length}`, title: p.title || p.id, testid: 'sprint-head',
      actions: next ? SD.ui.button({ label: `Next: sprint ${i + 2}`, href: `#/practice/sprints/${next.id}`, kind: 'ghost', iconRight: 'arrow-right' }) : '',
    })}
      <div class="layout-2"><div class="col-stack">
        <section class="card sprint-card"><p class="q-reveal-title">The prompt</p><p class="sprint-text">${p.prompt}</p>${p.source ? html`<p class="field-hint">Calibration source: ${p.url ? L.extLink(p.url, p.source) : p.source}${p.checked ? `, checked ${L.day(p.checked)}` : ''}.</p>` : ''}</section>
        <section class="card">${L.lastAttemptLine(p.id)}<div data-quiz-host="sprint"></div></section></div>
        <aside class="col-stack"><section class="card side-card"><h2 class="side-title">${icon('timer', { size: 16 })}Five minutes</h2><div data-sprint-timer></div><p class="side-text">Say each step out loud: per day, per second, the peak, then bytes. Round hard; a factor of two is fine.</p></section></aside></div>`);
    const timer = L.countdown(rootEl.querySelector('[data-sprint-timer]'), { id: `${p.id}-timer`, minutes: 5, label: 'Sprint' });
    const h = L.mountQuiz(rootEl.querySelector('[data-quiz-host="sprint"]'), qs, {
      id: p.id, mode: 'list',
      onResult(q, r, a) {
        SD.store.update((d) => { d.estimates[`${p.id}/${q.ask}`] = { value: Number.isFinite(r.value) ? r.value : null, at: L.nowISO(), ok: !!r.ok }; }, { estimate: p.id });
      },
    });
    return () => { timer.destroy(); h.destroy(); };
  }

  SD.router.register('practice', renderHub, { title: 'Practice', nav: 'practice' });
  SD.router.register('practice/cards', renderCards, { title: 'Flashcards', nav: 'practice' });
  SD.router.register('practice/weekly', renderWeekly, { title: 'Weekly mixed quiz', nav: 'practice' });
  SD.router.register('practice/sprints', renderSprints, { title: (args) => { const p = args[0] && SD.C.presets[args[0]]; return p ? p.title : 'Estimation sprints'; }, nav: 'practice' });
  SD.screens.practice = renderHub;
})(typeof window !== 'undefined' ? window : globalThis);
