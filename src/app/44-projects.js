/* #/projects — the portfolio projects P1–P4. #/projects/<id> — problem, features, stack, milestones with saved
   checkboxes (projects[id].items), the acceptance checklist, stretch goals, the scoring rubric (self-scored),
   the README template (copy, or download as README.md), resume-bullet templates (copy) and the STAR story prompts
   tied to the project, plus notes (projects[id].notes). */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const L = SD.learn;
  const { html, raw } = U;
  const icon = (n, o) => SD.ui.icon(n, o);
  const D = () => SD.store.data;

  const keysOf = (p) => {
    const keys = [];
    (p.milestones || []).forEach((m, i) => (m.items || []).forEach((x, j) => keys.push(`m${i + 1}.${j + 1}`)));
    (p.acceptance || []).forEach((x, i) => keys.push(`a${i + 1}`));
    return keys;
  };
  function progress(p) {
    const items = (D().projects[p.id] || {}).items || {};
    const keys = keysOf(p);
    const done = keys.filter((k) => items[k]).length;
    return { done, total: keys.length, pct: keys.length ? (done / keys.length) * 100 : 0 };
  }
  /** STAR prompts tied to the project: its own `stories`, behavioural prompts that name it, else the four A10 themes
      (ownership, conflict, failure, learning) asked about this project. */
  const stories = (p) => {
    const own = (p.stories || []).map((s) => ({ title: s.title || s.theme || '', prompt: s.prompt, raw: true }));
    const beh = ((SD.C.interview || {}).behavioural || []).filter((s) => s && (s.project === p.id || (Array.isArray(s.projects) && s.projects.includes(p.id)))).map((s) => ({ title: s.title || '', prompt: s.prompt, raw: false }));
    if (own.length || beh.length) return own.concat(beh);
    const name = String(p.title || p.id).split(':')[0].trim();
    return [
      { title: 'Ownership', prompt: `The part of ${name} you owned end to end: what you decided on your own, what you measured first and what changed because of it.` },
      { title: 'Conflict', prompt: `A design choice in ${name} where a reviewer (or your own first plan) disagreed with you: the options, the criteria you compared them on, and how it was settled.` },
      { title: 'Failure', prompt: `Something in ${name} that broke or missed its target: how you found out, what you did in the first hour and what you changed afterwards.` },
      { title: 'Learning', prompt: `What you had to learn quickly to build ${name}, how you learned it and how you checked that you had it right.` },
    ].map((s) => Object.assign(s, { raw: false }));
  };

  function renderList(rootEl) {
    const list = SD.C.projects || [];
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      eyebrow: 'Projects', title: 'Portfolio projects', testid: 'projects-head',
      lead: 'Each project pairs a running prototype with a design document (requirements, estimates, diagrams, decisions, failure analysis), because interviewers ask about both.',
    })}
      ${list.length ? html`<div class="proj-grid">${list.map((p) => {
        const pr = progress(p);
        return html`<article class="card proj-card" data-testid="project-card"><div class="proj-top"><span class="proj-id">${String(p.id).toUpperCase()}</span>
          <div><h2 class="proj-title"><a href="#/projects/${p.id}">${p.title}</a></h2><p class="muted small">${(p.modules || []).map((id) => { const m = L.module(id); return m ? `M${m.num}` : id; }).join(', ')}${(p.stack || []).length ? ` · ${p.stack.slice(0, 4).join(', ')}` : ''}</p></div></div>
          <p class="proj-problem">${U.textOf(p.problem || '').slice(0, 220)}${U.textOf(p.problem || '').length > 220 ? '…' : ''}</p>
          <div class="progress-row">${SD.ui.progressBar(pr.pct, { label: `${p.id} milestones and acceptance`, size: 'sm' })}<span class="progress-value">${pr.done}/${pr.total}</span></div>
          <div class="hub-foot">${SD.ui.button({ label: 'Open the project', href: `#/projects/${p.id}`, kind: 'secondary', size: 'sm', iconRight: 'arrow-right' })}</div></article>`;
      })}</div>` : html`<div class="card">${SD.ui.empty({ title: 'No projects in this build', body: L.srcNote('src/content/projects/p1.yaml to p4.yaml') })}</div>`}`);
    return null;
  }

  function renderProject(rootEl, p) {
    const rec = D().projects[p.id] || {};
    const items = rec.items || {};
    const scores = rec.scores || {};
    const box = (key, label) => html`<label class="check-row proj-check"><input type="checkbox" data-pitem="${key}"${raw(items[key] ? ' checked' : '')}><span>${raw(label)}</span></label>`;
    const st = stories(p);
    const readme = p.readmeText || '';
    const pr = progress(p);
    let n = 0;
    const part = (pid, title, body, o) => L.part(Object.assign({ id: pid, num: ++n, title, body }, o || {}));
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Projects', href: '#/projects' }, { label: String(p.id).toUpperCase() }], eyebrow: html`<span>Project ${String(p.id).toUpperCase()}</span>${(p.modules || []).length ? html`<span>· Modules ${(p.modules || []).map((id) => (L.module(id) || {}).num || id).join(', ')}</span>` : ''}`,
      title: p.title, testid: 'project-head',
      meta: html`<span class="page-meta-item" data-proj-progress>${icon('check-circle', { size: 16 })}${pr.done} of ${pr.total} milestones and checks done</span>`,
    })}
      <div class="proj-body">
        ${part('problem', 'The problem', html`${L.prose(p.problem)}${(p.features || []).length ? html`<h3 class="h-sub">Features</h3>${L.checkList(p.features)}` : ''}${(p.stack || []).length ? html`<h3 class="h-sub">Stack</h3><p class="row-sm">${p.stack.map((s) => SD.ui.badge(s, 'neutral'))}</p>` : ''}`)}
        ${part('milestones', 'Milestones', html`<p class="part-sub">Tick items as you finish them; the ticks are saved.</p>${(p.milestones || []).map((m, i) => html`<div class="milestone-box"><h3 class="milestone-title">${icon('flag', { size: 16 })}${m.title || `Milestone ${i + 1}`}</h3>${(m.items || []).map((x, j) => box(`m${i + 1}.${j + 1}`, x))}</div>`)}`)}
        ${part('acceptance', 'Acceptance checklist', html`<p class="part-sub">Done when every line holds and the numbers are measured, not assumed.</p>${(p.acceptance || []).map((x, i) => box(`a${i + 1}`, x))}
          ${(p.stretch || []).length ? html`<h3 class="h-sub">Stretch goals</h3>${(p.stretch || []).map((x, i) => box(`s${i + 1}`, x))}` : ''}`)}
        ${(p.rubric || []).length ? part('rubric', 'Scoring rubric', html`<p class="part-sub">Score your project from 1 to 4 on each line; a 2 and a 4 are described.</p>
          <div class="rubric">${p.rubric.map((r, i) => html`<fieldset class="rubric-row"><legend class="rubric-dim">${raw(r.criterion || '')}</legend><div class="rubric-grid"><div class="rubric-info"><div class="rubric-ex"><p><span class="rubric-tag tag-2">Sounds like a 2</span>${raw(r.two || '')}</p><p><span class="rubric-tag tag-4">Sounds like a 4</span>${raw(r.four || '')}</p></div></div>
            <div class="rubric-score">${SD.ui.segmented({ name: `${p.id}-r${i + 1}`, label: `${U.textOf(r.criterion)}: score from 1 to 4`, options: [1, 2, 3, 4].map((k) => ({ value: String(k), label: String(k) })), value: scores[`r${i + 1}`] != null ? String(scores[`r${i + 1}`]) : '', size: 'sm' })}</div></div></fieldset>`)}</div>
          <p class="field-hint" data-proj-mean>${meanText(p, scores)}</p>`) : ''}
        ${part('publish', 'Publish it', html`${L.prose(p.publish)}
          ${readme ? html`<h3 class="h-sub">README template</h3><div class="btn-row">${SD.ui.button({ label: 'Copy the template', icon: 'copy', kind: 'secondary', size: 'sm', attrs: { 'data-copy': readme } })}${SD.ui.button({ label: 'Download README.md', icon: 'download', kind: 'secondary', size: 'sm', act: 'dl-text', testid: 'dl-readme', attrs: { 'data-key': 'readme', 'data-name': 'README.md', 'data-mime': 'text/markdown;charset=utf-8' } })}</div>
            ${SD.ui.tabs({ id: `${p.id}-readme`, label: 'README template', tabs: [{ id: 'preview', label: 'Preview', html: String(html`<div class="readme-preview prose">${raw(p.readme || '')}</div>`) }, { id: 'md', label: 'Markdown', html: String(SD.ui.codeBlock(readme, 'text', { title: 'README.md', maxHeight: '420px', wrap: true })) }] })}
            <p class="field-hint">Replace every [N] and [X] with a measured number before you publish.</p>` : ''}`)}
        ${(p.bullets || []).length ? part('bullets', 'Resume bullets', html`<p class="part-sub">Fill in the brackets with your measured numbers. Copy one at a time.</p><ul class="bullets" role="list">${p.bullets.map((b) => html`<li class="bullet"><p>${b}</p>${SD.ui.button({ label: 'Copy', icon: 'copy', kind: 'ghost', size: 'sm', attrs: { 'data-copy': b } })}</li>`)}</ul>`) : ''}
        ${part('stories', 'STAR story prompts', st.length ? html`<p class="part-sub">Interviewers ask about what you built. Prepare each story as Situation, Task, Action, Result, in about two minutes.</p><ul class="stories" role="list">${st.map((s) => html`<li class="story">${icon('interview', { size: 18 })}<div>${s.title ? html`<p class="story-title">${s.title}</p>` : ''}<p>${s.raw ? raw(s.prompt || '') : s.prompt}</p></div></li>`)}</ul>${SD.ui.button({ label: 'Practise them in a behavioural mock', href: '#/interview/mock/behavioural', kind: 'secondary', size: 'sm', icon: 'timer' })}`
          : html`<p class="muted">No story prompts are tied to this project yet. The behavioural mock round has the four STAR themes (ownership, conflict, failure, learning).</p>${SD.ui.button({ label: 'Behavioural mock', href: '#/interview/mock/behavioural', kind: 'secondary', size: 'sm', icon: 'timer' })}`)}
        ${L.notesBox(`project:${p.id}`, 'Decisions you made, numbers you measured, what you would change at 100 times the load.', { title: 'Project notes' })}
      </div>`);
    const texts = { readme };
    const offDl = L.wireDownloads(rootEl, texts);
    const offNotes = L.wireNotes(rootEl);
    const onChange = (e) => {
      const t = e.target;
      if (t.dataset.pitem) {
        SD.store.update((d) => { const x = d.projects[p.id] || (d.projects[p.id] = {}); x.items = x.items || {}; if (t.checked) x.items[t.dataset.pitem] = 1; else delete x.items[t.dataset.pitem]; }, { project: p.id });
        const pp = progress(p);
        const el = rootEl.querySelector('[data-proj-progress]');
        if (el) el.innerHTML = String(html`${icon('check-circle', { size: 16 })}${pp.done} of ${pp.total} milestones and checks done`);
      } else if (t.name && t.name.startsWith(`${p.id}-r`)) {
        const k = t.name.slice(p.id.length + 1);
        SD.store.update((d) => { const x = d.projects[p.id] || (d.projects[p.id] = {}); x.scores = x.scores || {}; x.scores[k] = Number(t.value); }, { project: p.id });
        const el = rootEl.querySelector('[data-proj-mean]');
        if (el) el.textContent = meanText(p, (D().projects[p.id] || {}).scores || {});
      }
    };
    rootEl.addEventListener('change', onChange);
    L.dedupeIds(rootEl, ['problem', 'milestones', 'acceptance', 'rubric', 'publish', 'bullets', 'stories']);
    L.toc(rootEl, U.$$('.proj-body > .lesson-part', rootEl).map((x) => ({ id: x.id, text: x.querySelector('.part-title span:last-child').textContent, level: 2 })));
    return () => { offDl(); offNotes(); rootEl.removeEventListener('change', onChange); };
  }
  function meanText(p, scores) {
    const vals = (p.rubric || []).map((r, i) => Number(scores[`r${i + 1}`])).filter((v) => v >= 1);
    if (!vals.length) return 'Self-checked: score each line to see your mean.';
    const mean = U.sum(vals) / vals.length;
    return `Self-checked: ${vals.length} of ${p.rubric.length} lines scored, mean ${U.fmtNum(mean, 2)}${vals.length === p.rubric.length ? (mean >= 3 && Math.min(...vals) > 1 ? '. Portfolio-ready by this rubric.' : '. Raise the lowest lines before you publish.') : '.'}`;
  }

  function render(rootEl, args) {
    if (!args[0]) return renderList(rootEl);
    const p = (SD.C.projects || []).find((x) => x.id === args[0]);
    if (!p) return L.missing(rootEl, { crumbs: [{ label: 'Projects', href: '#/projects' }, { label: args[0] }], title: 'Project not found', emptyTitle: `“${args[0]}” is not a project of this course`, body: 'Projects are p1 to p4.', action: SD.ui.button({ label: 'All projects', href: '#/projects', kind: 'primary' }) });
    return renderProject(rootEl, p);
  }
  SD.router.register('projects', render, { title: (args) => { const p = (SD.C.projects || []).find((x) => x.id === args[0]); return p ? `${String(p.id).toUpperCase()} ${p.title}` : 'Projects'; }, nav: 'projects' });
  SD.screens.projects = render;
})(typeof window !== 'undefined' ? window : globalThis);
