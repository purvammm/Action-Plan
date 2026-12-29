// Reference: cheat sheets, glossary, commands, version matrix, migration page,
// annotation index, production-readiness checklist.

Router.route('#/reference', (p, main) => {
  Layout.setCrumbs([{ label: 'Reference' }]);
  const D = Data.get();
  const tile = (title, text, href) => h('a', { class: 'card card-link', href }, h('h3', { style: 'margin:0 0 .3em', text: title }), h('p', { class: 'small muted', style: 'margin:0', text }));
  main.append(h('div', { class: 'page wide' }, UI.pageHead('Reference', 'Reference', 'Printable cheat sheets, a glossary, a command and API quick reference, and the pages you reach for during a migration or a production review.'), h('div', { class: 'grid grid-3' }, tile('Glossary', `${D.glossary.length} terms, searchable, with US spellings as aliases.`, '#/reference/glossary'), tile('Commands and APIs', 'Maven, Gradle, Docker Compose, psql, valkey-cli, Kafka, curl, jcmd, JFR and k6.', '#/reference/commands'), tile('Version matrix', 'Every version the course uses, with sources and check dates.', '#/reference/versions'), tile('Spring Boot 3 to 4 migration', 'Modular starters, Jackson 3, JSpecify, RestTemplate deprecation and more.', '#/reference/migration'), tile('Annotation index', 'Every annotation in the course with its package and lesson.', '#/reference/annotations'), tile('Production-readiness checklist', 'Printable; the checklist the M12 review lab completes.', '#/reference/readiness')), h('section', { class: 'section' }, h('h2', { text: 'Cheat sheets' }), D.cheatsheets.length ? h('div', { class: 'grid grid-3' }, D.cheatsheets.map((c) => tile(c.title, c.module ? `Module ${Data.module(c.module)?.num} · ${c.sections.length} sections` : `${c.sections.length} sections`, `#/reference/cheatsheets/${c.id}`))) : UI.empty('No cheat sheets in this build.'))));
});

Router.route('#/reference/cheatsheets/:id', ({ id }, main) => {
  const c = Data.sheet(id);
  if (!c) return Router.go('#/notfound');
  const m = c.module ? Data.module(c.module) : null;
  Layout.setCrumbs([{ label: 'Reference', href: '#/reference' }, { label: c.title }]);
  const page = h('article', { class: 'page' }, UI.pageHead(m ? `Cheat sheet · Module ${m.num}` : 'Cheat sheet', c.title, c.intro || ''), h('div', { class: 'btn-row no-print', style: 'margin-bottom:12px' }, h('button', { type: 'button', class: 'btn', on: { click: () => window.print() } }, UI.icon('printer'), 'Print'), m ? h('a', { class: 'btn btn-ghost', href: `#/learn/${m.id}`, html: `Module ${m.num}: ${U.inline(m.title)}` }) : null));
  const toc = [];
  c.sections.forEach((s, i) => {
    const sid = `cs-${i}`;
    toc.push({ id: sid, label: U.plainInline(s.title) });
    page.append(h('section', { class: 'section', id: sid, 'aria-labelledby': `${sid}-h` }, h('h2', { id: `${sid}-h`, html: U.inline(s.title) }), h('div', { html: s.md })));
  });
  main.append(page);
  Layout.setToc(toc);
});

Router.route('#/reference/glossary', (p, main) => {
  Layout.setCrumbs([{ label: 'Reference', href: '#/reference' }, { label: 'Glossary' }]);
  const terms = [...Data.get().glossary].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }));
  const sId = U.uid('g');
  const input = h('input', { type: 'search', id: sId, placeholder: 'Search terms (US spellings work too)' });
  const list = h('div', { class: 'gloss-list' });
  const draw = () => {
    const q = input.value.toLowerCase().trim();
    const shown = terms.filter((t) => !q || t.term.toLowerCase().includes(q) || (t.aliases || []).some((a) => a.toLowerCase().includes(q)) || U.plain(t.def).toLowerCase().includes(q));
    let letter = '';
    let group = null; // one <dl> per letter, so the headings sit outside the definition lists
    list.replaceChildren();
    for (const t of shown) {
      const L = t.term[0].toUpperCase().replace(/[^A-Z]/, '#');
      if (L !== letter) {
        letter = L;
        list.append(h('h2', { style: 'margin:1.2em 0 .3em', text: L }));
        list.append((group = h('dl', { class: 'gloss-group', style: 'margin:0' })));
      }
      const m = t.module ? Data.module(t.module) : null;
      group.append(h('div', { class: 'card', id: `g-${U.slug(t.term)}`, style: 'margin:8px 0;padding:12px 16px' }, h('dt', null, h('a', { href: `#/reference/glossary/${U.slug(t.term)}`, html: `<strong>${U.inline(t.term)}</strong>` }), (t.aliases || []).length ? h('span', { class: 'small muted', text: ` · also ${t.aliases.join(', ')}` }) : null), h('dd', { style: 'margin:.3em 0 0', html: t.def }), m ? h('dd', { class: 'small', style: 'margin:.2em 0 0' }, h('a', { href: `#/learn/${m.id}`, text: `Module ${m.num}` })) : null));
    }
    if (!shown.length) list.append(UI.empty('No terms match.'));
    UI.enhance(list);
  };
  input.addEventListener('input', draw);
  main.append(h('div', { class: 'page' }, UI.pageHead('Reference', 'Glossary', `${terms.length} terms used in the course.`), h('div', { class: 'field' }, h('label', { for: sId, class: 'sr-only', text: 'Search the glossary' }), input), list));
  draw();
});
Router.route('#/reference/glossary/:slug', ({ slug }, main) => {
  const t = Data.term(slug);
  if (!t) return Router.go('#/reference/glossary');
  Layout.setCrumbs([{ label: 'Reference', href: '#/reference' }, { label: 'Glossary', href: '#/reference/glossary' }, { label: t.term }]);
  const m = t.module ? Data.module(t.module) : null;
  const uses = Data.allLessons().filter(({ lesson }) => (lesson.how + lesson.production + lesson.simple).includes(`data-term="${slug}"`)).slice(0, 12);
  main.append(h('article', { class: 'page' }, UI.pageHead('Glossary', t.term, ''), h('div', { class: 'card' }, h('div', { class: 'prose', html: t.def }), (t.aliases || []).length ? h('p', { class: 'small muted', text: `Also written: ${t.aliases.join(', ')}` }) : null, (t.see || []).length ? h('p', { class: 'small' }, 'See also: ', t.see.map((s, i) => [i ? ', ' : '', h('a', { href: `#/reference/glossary/${U.slug(s)}`, text: s })])) : null, m ? h('p', { class: 'small' }, h('a', { href: `#/learn/${m.id}`, html: `Taught in Module ${m.num}: ${U.inline(m.title)}` })) : null), uses.length ? sectionEl('uses', null, 'Used in these lessons', h('ul', null, uses.map(({ lesson, module }) => h('li', null, h('a', { href: `#/learn/${module.id}/${lesson.id}`, html: `${lesson.num} ${U.inline(lesson.title)}` }))))) : null));
});

Router.route('#/reference/commands', (p, main) => {
  Layout.setCrumbs([{ label: 'Reference', href: '#/reference' }, { label: 'Commands' }]);
  const pg = Data.get().pages?.commands;
  if (!pg) return main.append(h('div', { class: 'page' }, UI.pageHead('Reference', 'Commands and APIs', ''), UI.empty('The command reference is not in this build.')));
  const sId = U.uid('c');
  const input = h('input', { type: 'search', id: sId, placeholder: 'Filter commands' });
  const body = h('div');
  const draw = () => {
    const q = input.value.toLowerCase().trim();
    body.replaceChildren(...pg.groups.map((g) => {
      const items = g.items.filter((it) => !q || it.cmd.toLowerCase().includes(q) || U.plain(it.what).toLowerCase().includes(q) || g.title.toLowerCase().includes(q));
      if (!items.length) return '';
      return h('section', { class: 'section' }, h('h2', { html: U.inline(g.title) }), h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', { scope: 'col', text: 'Command' }), h('th', { scope: 'col', text: 'What it does' }))), h('tbody', null, items.map((it) => h('tr', null, h('td', null, h('code', { text: it.cmd })), h('td', { class: 'small', html: it.what })))))));
    }));
  };
  input.addEventListener('input', draw);
  main.append(h('div', { class: 'page wide' }, UI.pageHead('Reference', pg.title || 'Commands and APIs', pg.intro || ''), h('div', { class: 'field' }, h('label', { for: sId, class: 'sr-only', text: 'Filter commands' }), input), body));
  draw();
});

Router.route('#/reference/versions', () => Router.go('#/settings/sources'));

Router.route('#/reference/migration', (p, main) => {
  Layout.setCrumbs([{ label: 'Reference', href: '#/reference' }, { label: 'Boot 3 to 4 migration' }]);
  const pg = Data.get().pages?.migration;
  if (!pg) return main.append(h('div', { class: 'page' }, UI.pageHead('Reference', 'Spring Boot 3 to 4 migration', ''), UI.empty('The migration page is not in this build.')));
  main.append(h('article', { class: 'page' }, UI.pageHead('Reference', pg.title, pg.intro || ''), (pg.items || []).map((it, i) => h('section', { class: 'card', style: 'margin:12px 0' }, h('h2', { style: 'margin-top:0;font-size:1.1rem', html: `${i + 1}. ${U.inline(it.title)}` }), h('div', { html: it.change || '' }), it.before ? h('div', { html: it.before }) : null, it.after ? h('div', { html: it.after }) : null, h('p', { class: 'small muted' }, 'Source: ', h('a', { href: it.url, target: '_blank', rel: 'noopener noreferrer', text: new URL(it.url).hostname + new URL(it.url).pathname.slice(0, 50) }), ` · checked ${it.checked}`)))));
});

Router.route('#/reference/annotations', (p, main) => {
  Layout.setCrumbs([{ label: 'Reference', href: '#/reference' }, { label: 'Annotation index' }]);
  const pg = Data.get().pages?.annotations;
  if (!pg) return main.append(h('div', { class: 'page' }, UI.pageHead('Reference', 'Annotation index', ''), UI.empty('The annotation index is not in this build.')));
  const sId = U.uid('a');
  const input = h('input', { type: 'search', id: sId, placeholder: 'Filter annotations' });
  const tbody = h('tbody');
  const items = [...(pg.items || [])].sort((a, b) => a.name.localeCompare(b.name));
  const draw = () => {
    const q = input.value.toLowerCase().trim();
    // Name matches first, then package matches, then matches in the description.
    const rank = (it) => (!q || it.name.toLowerCase().includes(q) ? 0 : (it.pkg || '').toLowerCase().includes(q) ? 1 : 2);
    tbody.replaceChildren(...items.filter((it) => !q || it.name.toLowerCase().includes(q) || (it.pkg || '').toLowerCase().includes(q) || U.plain(it.what).toLowerCase().includes(q)).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).map((it) => {
      const l = it.lesson ? Data.lesson(it.lesson) : null;
      return h('tr', null, h('td', null, h('code', { text: it.name })), h('td', { class: 'small', html: it.what }), h('td', { class: 'small' }, h('code', { text: it.pkg || '' })), h('td', { class: 'small' }, l ? h('a', { href: `#/learn/${l.module.id}/${l.lesson.id}`, text: l.lesson.num }) : ''));
    }));
  };
  input.addEventListener('input', draw);
  main.append(h('div', { class: 'page wide' }, UI.pageHead('Reference', pg.title, pg.intro || ''), h('div', { class: 'field' }, h('label', { for: sId, class: 'sr-only', text: 'Filter annotations' }), input), h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, ['Annotation', 'What it does', 'Package', 'Lesson'].map((t) => h('th', { scope: 'col', text: t })))), tbody))));
  draw();
});

Router.route('#/reference/readiness', (p, main) => {
  Layout.setCrumbs([{ label: 'Reference', href: '#/reference' }, { label: 'Production readiness' }]);
  const pg = Data.get().pages?.readiness;
  if (!pg) return main.append(h('div', { class: 'page' }, UI.pageHead('Reference', 'Production-readiness checklist', ''), UI.empty('The checklist is not in this build.')));
  const st = () => Store.state.checklists.readiness || {};
  let total = 0;
  const groups = (pg.groups || []).map((g, gi) => h('section', { class: 'card', style: 'margin:12px 0' }, h('h2', { style: 'margin-top:0;font-size:1.1rem', html: U.inline(g.title) }), g.items.map((it, ii) => {
    total++;
    const key = `${gi}-${ii}`;
    const id = U.uid('rd');
    const cb = h('input', { type: 'checkbox', id, checked: !!st()[key], on: { change: () => Store.update((s) => ((s.checklists.readiness ||= {})[key] = cb.checked), 'checklists') } });
    return h('div', { class: 'check', style: 'border-top:1px solid var(--border);padding:10px 0' }, cb, h('label', { for: id, style: 'flex:1' }, U.il(it.text, 'strong'), it.evidence ? h('div', { class: 'small muted', html: `Evidence: ${U.plain(it.evidence)}` }) : null));
  })));
  main.append(h('article', { class: 'page' }, UI.pageHead('Reference', pg.title, pg.intro || ''), h('div', { class: 'btn-row no-print' }, h('button', { type: 'button', class: 'btn', on: { click: () => window.print() } }, UI.icon('printer'), 'Print the checklist'), h('span', { class: 'small muted', text: `${Object.values(st()).filter(Boolean).length} of ${total} ticked` })), groups));
});
