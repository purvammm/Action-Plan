/* Reference views: #/reference/cheatsheet/:id (reference sheets from COURSE.addCheatsheet and inline module
   sheets by module id, printable), #/reference/page/:id (COURSE.pages), #/reference/glossary (?term= opens
   one term; search box filters). Glossary and the service map show an empty state until their content exists. */
(function () {
  'use strict';
  var h = U.h;

  function findSheet(id) {
    var C = App.course.data();
    var s = (C.cheatsheets || []).filter(function (x) { return x.id === id; })[0];
    if (s) return { id: s.id, title: s.title, blocks: s.blocks, module: s.module };
    var m = App.course.module(id);
    if (m && m.cheatsheet && m.cheatsheet.blocks) return { id: m.id, title: m.cheatsheet.title, blocks: m.cheatsheet.blocks, module: m.id };
    if (m && m.cheatsheet && m.cheatsheet.ref) return findSheet(m.cheatsheet.ref);
    return null;
  }

  App.route('/reference/cheatsheet/:id', function (ctx) {
    var s = findSheet(ctx.params.id);
    if (!s) { App.lv.notFound(ctx, 'Cheat sheet not found', 'There is no cheat sheet "' + ctx.params.id + '" in this build.', [{ label: 'Reference', href: '#/reference', primary: true }]); return; }
    var m = s.module ? App.course.module(s.module) : null;
    ctx.el.appendChild(h('article', { class: 'cheatsheet stack-lg stack' },
      UI.pageHead({ eyebrow: 'Cheat sheet' + (m ? ' · Module ' + App.course.moduleNum(m) : ''), title: s.title || s.id,
        actions: [UI.button('Print', { icon: 'print', onClick: function () { App.print('cheatsheet'); } }), m ? UI.button('Module ' + App.course.moduleNum(m), { href: App.href.module(m.id), icon: 'chevLeft' }) : null].filter(Boolean) }),
      h('div', { class: 'cheatsheet-body', html: App.lv.blocks(s.blocks || [], { idPrefix: 'cs-' + s.id + '-' }) })));
    App.lv.hydrate(ctx.el);
  }, { tab: 'more', wide: true, title: 'Cheat sheet' });

  App.route('/reference/page/:id', function (ctx) {
    var p = (App.course.data().pages || []).filter(function (x) { return x.id === ctx.params.id; })[0];
    if (!p) { App.lv.notFound(ctx, 'Page not found', 'There is no page "' + ctx.params.id + '" in this build.', [{ label: 'Reference', href: '#/reference', primary: true }]); return; }
    var body = p.blocks || p.body || p.md || '';
    ctx.el.appendChild(h('article', { class: 'ref-page stack-lg stack' },
      UI.pageHead({ eyebrow: 'Reference', title: p.title || p.id, lede: p.lede || p.summary || '', actions: [UI.button('Print', { icon: 'print', onClick: function () { App.print('page'); } })] }),
      h('div', { html: App.lv.blocks(body, { idPrefix: 'pg-' + p.id + '-' }) }),
      p.refs ? App.lv.part('page-refs', 'Sources', [App.lv.refs(p.refs)]) : null));
    App.lv.hydrate(ctx.el);
  }, { tab: 'more', title: 'Reference page' });

  App.route('/reference/glossary', function (ctx) {
    var terms = (App.course.data().glossary || []).slice().sort(function (a, b) { return String(a.term).localeCompare(String(b.term)); });
    var wanted = ctx.query && ctx.query.term ? String(ctx.query.term).toLowerCase() : '';
    var list = h('dl', { class: 'glossary-list stack' });
    var input = h('input', { class: 'input', type: 'search', id: 'gl-filter', placeholder: 'Filter terms', autocomplete: 'off', value: wanted, oninput: render });
    function render() {
      var f = input.value.trim().toLowerCase();
      list.innerHTML = '';
      var shown = terms.filter(function (t) { return !f || String(t.term).toLowerCase().indexOf(f) >= 0 || (t.aka || []).join(' ').toLowerCase().indexOf(f) >= 0; });
      shown.forEach(function (t) {
        list.appendChild(h('div', { class: 'glossary-item card', id: 'term-' + U.slug(t.term) },
          h('dt', null, h('strong', null, t.term), t.aka && t.aka.length ? h('span', { class: 'small muted' }, ' (' + t.aka.join(', ') + ')') : null),
          h('dd', { class: 'prose', html: App.md(t.def || t.definition || '') }),
          t.lesson ? h('dd', { class: 'small' }, App.lv.lessonLink(t.lesson)) : null));
      });
      if (!shown.length) list.appendChild(h('p', { class: 'muted' }, terms.length ? 'No term matches "' + input.value + '".' : 'The glossary is not in this build yet. Terms used in lessons are defined where they first appear.'));
    }
    ctx.el.appendChild(h('div', { class: 'stack-lg stack' },
      UI.pageHead({ eyebrow: 'Reference', title: 'Glossary', lede: terms.length ? U.plural(terms.length, 'term') + ', each linked to the lesson that teaches it.' : '' }),
      UI.field('Filter', input), list));
    render();
  }, { tab: 'more', title: 'Glossary' });
})();
