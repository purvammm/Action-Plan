/* 35-projects.js — portfolio projects P1–P4: milestones, acceptance checklists, rubric, README and resume bullets. */
(function () {
  'use strict';
  const GA = window.GA, h = GA.h, D = GA.data, store = GA.store;
  const projects = () => D.projects || [];
  const find = (id) => projects().find((p) => String(p.id).toLowerCase() === String(id).toLowerCase());
  const htmlOf = (v) => (v == null ? '' : typeof v === 'string' ? v : '');
  const listOf = (arr) => h('ul', null, (arr || []).map((x) => h('li', { html: typeof x === 'string' ? x : (x.text_html || x.title_html || GA.esc(x.title || x.text || JSON.stringify(x))) })));

  function accKey(p) { return `proj:${p.id}:acceptance`; }

  function renderList(params, main) {
    const page = h('div', { class: 'page' });
    page.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Projects'), h('h1', null, 'Portfolio projects'),
      h('p', { class: 'lead', style: 'margin-bottom:0' }, 'Four projects, one system: Pravah Mitra grows from a script into a production service. Each lab adds a measured improvement.'))));
    if (!projects().length) {
      // the briefs come later; the labs that build the projects are already here
      const labs = D.modules.flatMap((m) => m.labs || []);
      page.appendChild(GA.ui.empty('The project briefs (milestones, acceptance checklist, rubric, README and resume templates) are not in this build yet. The labs below already build their parts.'));
      if (labs.length) page.appendChild(h('ul', null, labs.map((lab) => h('li', null, h('a', { href: `#/practice/lab/${lab.id}` }, `${lab.num || 'Lab'} · ${lab.title}`), h('span', { class: 'muted small' }, ` (Module ${(GA.idx.module[lab.module] || {}).num || ''})`)))));
    }
    const grid = h('div', { class: 'grid two' });
    for (const p of projects()) {
      const n = (p.acceptance || []).length, done = GA.ui.checkCount(accKey(p));
      // h2 at the h3 size of styles.css: the tiles follow the page's h1 (axe heading-order) and look as before
      grid.appendChild(h('a', { class: 'card hub-tile', href: `#/projects/${p.id}` }, h('p', { class: 'eyebrow', style: 'margin:0' }, p.id), h('h2', { style: 'font-size:1.17rem;margin:.1em 0 .4em' }, p.title || p.id),
        h('div', { class: 'muted small', html: (p.problem_html || '').replace(/<[^>]+>/g, ' ').slice(0, 220) + '…' }),
        h('div', { style: 'margin-top:10px' }, GA.ui.progressBar(n ? done / n : 0, `Acceptance ${done}/${n}`))));
    }
    page.appendChild(grid);
    main.appendChild(page);
  }

  function renderProject(params, main) {
    const p = find(params.id);
    const page = h('div', { class: 'page narrow' });
    main.appendChild(page);
    if (!p) { page.appendChild(h('h1', null, 'Project not found')); return; }
    page.appendChild(h('div', { class: 'crumbs' }, h('a', { href: '#/projects' }, 'Projects'), h('span', null, '›'), h('span', null, p.id)));
    page.appendChild(h('div', { class: 'page-head' }, h('div', null, h('p', { class: 'eyebrow' }, p.id), h('h1', null, p.title || p.id),
      p.modules ? h('p', { class: 'muted', style: 'margin:.3em 0 0' }, 'Built in ', (p.modules || []).map((id, i) => [i ? ', ' : '', GA.idx.module[id] ? h('a', { href: `#/learn/${id}` }, `M${GA.idx.module[id].num}`) : id])) : null)));
    const toc = [];
    const sec = (id, title, node) => { if (!node) return; const sid = `${p.id}-${id}`; toc.push({ id: sid, text: title, level: 2 }); page.appendChild(h('section', null, h('h2', { id: sid }, title), node)); };
    sec('problem', 'Problem', p.problem_html ? GA.ui.enhance(h('div', { class: 'prose', html: p.problem_html })) : null);
    sec('features', 'Features', p.features ? listOf(p.features) : null);
    sec('stack', 'Stack', p.stack ? listOf(p.stack) : null);
    if (p.milestones) {
      const box = h('div');
      for (const ms of p.milestones) {
        const labId = ms.lab;
        const st = labId ? GA.plan.statusOf({ id: labId, kind: 'lab' }) : null;
        box.appendChild(h('div', { class: 'card tight' }, h('div', { class: 'card-head' }, h('h3', { style: 'margin:0', html: ms.title_html || GA.esc(ms.title || '') }),
          labId ? (GA.idx.lab[labId] ? h('a', { class: 'btn small', href: `#/practice/lab/${labId}` }, st && st.status === 'done' ? '✓ Lab done' : 'Open lab') : GA.ui.badge(labId, 'muted')) : null),
          ms.items ? listOf(ms.items) : null));
      }
      sec('milestones', 'Milestones', box);
    }
    if (p.acceptance) sec('acceptance', 'Acceptance checklist', h('div', null, h('p', { class: 'muted small' }, 'Tick an item only when you have measured it. Your ticks are saved.'), GA.ui.checklist(accKey(p), p.acceptance)));
    sec('stretch', 'Stretch goals', p.stretch ? listOf(p.stretch) : null);
    if (p.rubric && p.rubric.length) {
      const rows = p.rubric.map((r) => h('tr', null, h('th', { scope: 'row', html: r.criterion_html || GA.esc(r.criterion || '') }), ['1', '2', '3', '4'].map((k) => h('td', { html: (r.levels && (r.levels[k + '_html'] || r.levels[k])) || '' }))));
      sec('rubric', 'Scoring rubric', h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Criterion'), h('th', null, '1'), h('th', null, '2'), h('th', null, '3'), h('th', null, '4'))), h('tbody', null, rows))));
    }
    if (p.readme_template != null || p.readme_template_html) {
      const text = typeof p.readme_template === 'string' ? p.readme_template : (p.readme_template_html || '').replace(/<[^>]+>/g, '');
      sec('readme', 'README template', h('div', null, GA.learn.codeBlock(text, 'markdown', 'README.md', { download: true })));
    }
    if (p.resume_bullets) {
      const saved = (store.state.widgets.resume || {})[p.id] || {};
      const box = h('div');
      p.resume_bullets.forEach((b, i) => {
        const raw = String(b).replace(/<[^>]+>/g, '');
        const parts = raw.split(/(\[[^\]]+\])/g);
        const line = h('p', { class: 'resume-line' });
        parts.forEach((part, j) => {
          if (/^\[[^\]]+\]$/.test(part)) {
            const k = `${i}:${j}`;
            const inp = h('input', { type: 'text', class: 'fill-in', 'aria-label': `Fill in ${part}`, placeholder: part.slice(1, -1), value: saved[k] || '', size: String(Math.max(4, part.length)) });
            inp.addEventListener('input', () => store.update((s) => { s.widgets.resume = s.widgets.resume || {}; s.widgets.resume[p.id] = s.widgets.resume[p.id] || {}; s.widgets.resume[p.id][k] = inp.value; }, { silent: true }));
            line.appendChild(inp);
          } else line.appendChild(document.createTextNode(part));
        });
        const copy = GA.ui.copyButton(() => Array.from(line.childNodes).map((n) => (n.tagName === 'INPUT' ? (n.value || n.placeholder) : n.textContent)).join(''));
        box.appendChild(h('div', { class: 'card tight' }, line, copy));
      });
      sec('resume', 'Resume bullets', h('div', null, h('p', { class: 'muted small' }, 'Replace each field with a number you measured in the labs. Never claim a result you cannot show.'), box));
    }
    sec('publish', 'What to publish', p.publish ? listOf(p.publish) : null);
    GA.layout.setToc(toc);
  }

  GA.router.register('/projects', renderList, { title: 'Projects' });
  GA.router.register('/projects/:id', renderProject, { title: (p) => (find(p.id) || {}).title || 'Project' });
})();
