/* #/sim — the simulators index; #/sim/<widget> — one widget full width with its description and the lessons
   that use it ("not in this build" when the widget is missing). #/canvas — saved design canvases;
   #/canvas/<id> — opens one (SD.canvas.open or the canvas widget, else a text area); #/canvas/new — a blank one. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const C = () => SD.C;
  const D = () => SD.store.data;

  let usesCache = null;
  /** Lessons whose content embeds a widget: { name: [lessonId] }. */
  function widgetUses() {
    if (usesCache) return usesCache;
    usesCache = {};
    for (const l of L.lessonOrder()) {
      const full = L.lesson(l.id);
      if (!full) continue;
      const s = JSON.stringify(full);
      const re = /data-widget=\\"([\w-]+)\\"/g;
      let m;
      while ((m = re.exec(s))) { const arr = usesCache[m[1]] || (usesCache[m[1]] = []); if (!arr.includes(l.id)) arr.push(l.id); }
    }
    return usesCache;
  }

  // ------------------------------------------------------------------ #/sim
  function renderIndex(rootEl) {
    const extra = SD.widgets.list().filter((w) => !L.SIMS.some((s) => s.name === w.name) && !['canvas', 'mock'].includes(w.name));
    const card = (s) => {
      const has = SD.widgets.has(s.name);
      const def = has ? SD.widgets.get(s.name) : null;
      const uses = widgetUses()[s.name] || [];
      return html`<article class="card sim-card${has ? '' : ' is-missing'}" data-testid="sim-card"><div class="sim-card-head"><span class="hub-icon">${icon(s.icon || 'bolt', { size: 20 })}</span>
        <div><h2 class="hub-title"><a href="#/sim/${s.name}">${(def && def.title) || s.title}</a></h2><p class="hub-sub">${has ? SD.ui.badge((def && def.label) || s.label, 'blue', { icon: 'bolt' }) : SD.ui.badge('Not in this build', 'outline')}</p></div></div>
        <p class="hub-text">${s.text}</p>${uses.length ? html`<p class="muted small">Used in ${uses.map((id) => (L.outline(id) || {}).num).join(', ')}</p>` : ''}
        <div class="hub-foot">${SD.ui.button({ label: has ? 'Open the simulator' : 'Details', href: `#/sim/${s.name}`, kind: has ? 'secondary' : 'ghost', size: 'sm', iconRight: 'arrow-right' })}</div></article>`;
    };
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Simulators' }], eyebrow: 'Practice', title: 'Simulators', testid: 'sims-head',
      lead: 'Every simulator asks for a prediction before it reveals anything, explains each step in words, and says honestly what it is: real arithmetic, a real algorithm on seeded input, or a documented simulation.',
    })}
      <div class="sim-grid">${L.SIMS.map(card)}${extra.map((w) => card({ name: w.name, title: w.title, label: w.label, text: 'An interactive model included in this build.' }))}
        <article class="card sim-card"><div class="sim-card-head"><span class="hub-icon">${icon('pen', { size: 20 })}</span><div><h2 class="hub-title"><a href="#/canvas">Design canvas</a></h2><p class="hub-sub">${SD.widgets.has('canvas') ? SD.ui.badge('Self-checked', 'blue', { icon: 'eye' }) : SD.ui.badge('Text fallback in this build', 'outline')}</p></div></div>
          <p class="hub-text">The component palette, synchronous and asynchronous connectors, notes per phase, a trace-a-request mode and the self-review checklist. Model answers open only after you commit.</p><div class="hub-foot">${SD.ui.button({ label: 'Open the canvases', href: '#/canvas', kind: 'secondary', size: 'sm', iconRight: 'arrow-right' })}</div></article>
        <article class="card sim-card"><div class="sim-card-head"><span class="hub-icon">${icon('interview', { size: 20 })}</span><div><h2 class="hub-title"><a href="#/interview/mock">Timed mock round</a></h2><p class="hub-sub">${SD.ui.badge('Self-checked', 'blue', { icon: 'eye' })}</p></div></div>
          <p class="hub-text">An unseen prompt with a phased clock, one interruption, then rubric self-scoring with the level each score suggests.</p><div class="hub-foot">${SD.ui.button({ label: 'Mock rounds', href: '#/interview/mock', kind: 'secondary', size: 'sm', iconRight: 'arrow-right' })}</div></article>
      </div>`);
    return null;
  }

  function renderSim(rootEl, name) {
    const s = L.SIMS.find((x) => x.name === name) || { name, title: name, text: '', label: '' };
    if (name === 'canvas') return L.redirect(rootEl, '#/canvas');
    if (name === 'mock') return L.redirect(rootEl, '#/interview/mock');
    const has = SD.widgets.has(name);
    const def = has ? SD.widgets.get(name) : null;
    const uses = widgetUses()[name] || [];
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Simulators', href: '#/sim' }, { label: (def && def.title) || s.title }],
      eyebrow: has ? html`${SD.ui.badge((def && def.label) || s.label, 'blue', { icon: 'bolt' })}` : 'Simulator', title: (def && def.title) || s.title, lead: s.text, testid: 'sim-head',
      meta: uses.length ? html`<span class="page-meta-item">${icon('learn', { size: 16 })}Used in: ${uses.map((id, i) => html`${i ? ', ' : ''}${L.lessonLink(id)}`)}</span>` : '',
    })}
      ${has ? html`<section class="card sim-stage" aria-label="${(def && def.title) || s.title}"><div class="sim-mount" data-sim-mount></div></section>`
        : html`<div class="card">${SD.ui.empty({ title: 'This simulator is not in this build', body: `“${s.title || name}” is not part of this file. Its lessons still explain the model in words and tables.`, action: SD.ui.button({ label: 'All simulators', href: '#/sim', kind: 'primary' }) })}</div>`}`);
    if (!has) return null;
    const w = SD.widgets.mount(rootEl.querySelector('[data-sim-mount]'), name, {}, { frame: false });
    return () => w.destroy();
  }

  // ------------------------------------------------------------------ canvases
  /** What a canvas id belongs to: { title, task, href, source }. Ids are "<quizId>--<questionId>" (SD.quiz), plus the
      walkthrough gate, review mini-rounds, checkpoint practicals, prompt-bank pages and blank canvases. */
  L.canvasTask = function (id) {
    const s = String(id || '');
    let m;
    if ((m = /^(.+)-tryit--(.+)$/.exec(s))) {
      const l = L.lesson(m[1]);
      const q = l && (l.tryit || []).find((x) => x.id === m[2]);
      if (l) return { title: `${l.num} ${l.title}`, sub: 'Try it: the timed design', href: L.lessonHref(l.id, l.assist === 'independent' ? 'design-first' : 'part-tryit'), task: q ? { prompt: q.prompt || q.q, minutes: q.minutes, checklist: q.checklist, model: q.model, first: !!q.first } : null };
    }
    if ((m = /^(m\d\d-l\d+)-first$/.exec(s))) { const l = L.lesson(m[1]); if (l) return { title: `${l.num} ${l.title}`, sub: 'Design it first', href: L.lessonHref(l.id, 'design-first'), task: { prompt: l.prompt, minutes: 25, first: true } }; }
    if ((m = /^(.+-review)-mini--/.exec(s))) { const r = C().reviews[m[1]]; if (r && r.miniround) return { title: r.miniround.title || r.title, sub: `${r.title}: mini-round`, href: `#/review/${r.id}#miniround`, task: { prompt: r.miniround.prompt, minutes: r.miniround.minutes, checklist: r.miniround.checklist, model: r.miniround.model } }; }
    if ((m = /^(.+-checkpoint)--practical$/.exec(s))) { const c = C().checkpoints[m[1]]; if (c && c.practical) return { title: c.practical.title || c.title, sub: `${c.title}: practical`, href: `#/checkpoint/${c.id}#practical`, task: { prompt: c.practical.prompt, minutes: c.practical.minutes, checklist: c.practical.checklist, model: c.practical.model } }; }
    if ((m = /^prompt-(.+)$/.exec(s))) { const p = (C().prompts || []).find((x) => x.id === m[1]); if (p) return { title: p.title, sub: 'Prompt bank', href: `#/interview/prompts/${p.id}`, task: { prompt: p.prompt, checklist: p.checklist || [], model: p.sde2 } }; }
    if (/^mock-/.test(s)) return { title: 'Mock round canvas', sub: 'Mock interview', href: '#/interview/mock', task: null };
    if (/^free-/.test(s)) return { title: `Blank canvas ${s.slice(5, 15)}`, sub: 'Your own canvas', href: '#/canvas', task: null };
    return { title: s, sub: 'Canvas', href: '#/canvas', task: null };
  };
  /** Saved canvases (from SD.canvas.list() when the canvas provides it, else the stored state), newest first. */
  L.canvasList = function () {
    const out = new Map();
    const add = (id, info) => { if (!id) return; const t = L.canvasTask(id); out.set(id, Object.assign({ id, title: t.title, sub: t.sub, href: t.href }, out.get(id) || {}, info || {})); };
    try {
      if (SD.canvas && typeof SD.canvas.list === 'function') for (const x of SD.canvas.list() || []) { if (typeof x === 'string') add(x); else if (x && x.id) add(x.id, { updated: x.updated || x.updatedAt || null, committed: x.committed || null, nodes: x.nodes != null ? x.nodes : null }); }
    } catch (e) { console.error(e); }
    for (const [id, c] of Object.entries(D().canvases || {})) add(id, { committed: (c && c.committed) || (out.get(id) || {}).committed || null, nodes: c && Array.isArray(c.n) ? c.n.length : null });
    for (const k of Object.keys(D().notes || {})) if (k.startsWith('canvas:')) add(k.slice(7), { text: true });
    return Array.from(out.values()).sort((a, b) => String(b.updated || b.committed || '').localeCompare(String(a.updated || a.committed || '')));
  };

  function renderCanvasList(rootEl) {
    const list = L.canvasList();
    const widget = SD.widgets.has('canvas') || !!(SD.canvas && SD.canvas.open);
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Design canvases' }], eyebrow: 'Practice', title: 'Design canvases', testid: 'canvas-head',
      lead: 'Every timed design you start is saved here: walkthrough tasks, review mini-rounds, checkpoint practicals and the prompt bank. Open one to keep working or to compare it with the model.',
      actions: SD.ui.button({ label: 'New blank canvas', href: '#/canvas/new', kind: 'primary', icon: 'plus', testid: 'new-canvas' }),
    })}
      ${!widget ? html`<p class="banner-inline">${icon('info', { size: 18 })}<span>The drawing canvas is not in this build: designs are written as text and kept with your notes.</span></p>` : ''}
      ${list.length ? html`<ul class="canvas-list" role="list">${list.map((c) => html`<li class="card canvas-row" data-testid="canvas-row"><span class="hub-icon">${icon('pen', { size: 18 })}</span><div class="canvas-main"><h2 class="canvas-title"><a href="#/canvas/${encodeURIComponent(c.id)}">${c.title}</a></h2>
          <p class="muted small">${c.sub}${c.nodes != null ? ` · ${U.plural(c.nodes, 'component')}` : ''}${c.text ? ' · written outline' : ''}</p></div>${c.committed ? SD.ui.badge('Committed', 'ok', { icon: 'check' }) : SD.ui.badge('Draft', 'outline')}</li>`)}</ul>`
        : html`<div class="card">${SD.ui.empty({ title: 'No canvases yet', body: 'Design tasks save their canvas here. Start with the timed design in a walkthrough, or open a blank canvas.', action: SD.ui.button({ label: 'New blank canvas', href: '#/canvas/new', kind: 'primary' }) })}</div>`}`);
    return null;
  }
  function renderCanvas(rootEl, id) {
    if (id === 'new') return L.redirect(rootEl, `#/canvas/free-${U.todayISO().replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6)}`);
    const t = L.canvasTask(id);
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Practice', href: '#/practice' }, { label: 'Design canvases', href: '#/canvas' }, { label: t.title }], eyebrow: t.sub, title: t.title, testid: 'canvas-page-head',
      actions: t.href && t.href !== '#/canvas' ? SD.ui.button({ label: 'Back to the task', href: t.href, kind: 'secondary', icon: 'arrow-left' }) : '',
    })}
      ${t.task && t.task.prompt ? html`<details class="card canvas-task"><summary class="canvas-task-sum">${icon('info', { size: 18 })}<span>The task</span>${icon('chevron-down', { size: 16, cls: 'acc-chevron' })}</summary>${L.prose(t.task.prompt)}</details>` : ''}
      <section class="card canvas-stage" aria-label="Canvas"><div data-canvas-mount></div></section>`);
    const cv = L.canvas(rootEl.querySelector('[data-canvas-mount]'), { id, task: t.task, label: 'Your design' });
    const offNotes = L.wireNotes(rootEl);
    return () => { offNotes(); cv.destroy(); };
  }

  SD.router.register('sim', (rootEl, args) => (args[0] ? renderSim(rootEl, args[0]) : renderIndex(rootEl)), {
    title: (args) => { if (!args[0]) return 'Simulators'; const d = SD.widgets.get(args[0]); const s = L.SIMS.find((x) => x.name === args[0]); return (d && d.title) || (s && s.title) || 'Simulator'; }, nav: 'practice',
  });
  SD.router.register('canvas', (rootEl, args) => (args[0] ? renderCanvas(rootEl, args[0]) : renderCanvasList(rootEl)), { title: (args) => (args[0] ? L.canvasTask(args[0]).title : 'Design canvases'), nav: 'practice' });
})(typeof window !== 'undefined' ? window : globalThis);
