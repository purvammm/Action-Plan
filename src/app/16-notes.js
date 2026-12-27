/* Notes (#/notes): every lesson note in one searchable list (newest first), with inline editing and
   deleting, and export as Markdown in course order (App.exportNotes, also used by Settings). Notes are
   written in the lesson view (round 2) through App.notes.set(lessonId, text). */
(function () {
  'use strict';
  var h = U.h;

  function titleOf(id) {
    var l = App.course.lesson(id);
    if (l) return { title: (l.num ? l.num + ' ' : '') + (l.title || id), module: App.course.lessonModule(id), href: App.href.lesson(id), order: orderOf(id) };
    var it = App.course.item(id);
    if (it) return { title: it.obj.title || id, module: it.module, href: App.href.item(id), order: orderOf(id) };
    if (/^star-\d+$/.test(id)) {
      var st = (App.course.data().behavioural || []).filter(function (b) { return b.id === id; })[0];
      if (st) return { title: 'STAR story: ' + U.stripMd(st.prompt), module: null, href: App.href.star ? App.href.star(id) : '#/interview/star', order: 2e5 + parseInt(id.slice(5), 10) };
    }
    return { title: id, module: null, href: null, order: 1e6 };
  }
  function orderOf(id) {
    var mods = App.course.modules();
    for (var i = 0; i < mods.length; i += 1) {
      var ls = mods[i].lessons || [];
      for (var j = 0; j < ls.length; j += 1) if (ls[j] && ls[j].id === id) return i * 1000 + j;
      if (mods[i].lab && mods[i].lab.id === id) return i * 1000 + 900;
    }
    return 1e6;
  }
  function when(iso) { return iso ? U.fmtDate(String(iso).slice(0, 10)) : ''; }

  App.exportNotes = function () {
    var notes = App.notes.all().map(function (n) { var t = titleOf(n.id); return { n: n, t: t }; }).sort(function (a, b) { return a.t.order - b.t.order || (a.n.id < b.n.id ? -1 : 1); });
    if (!notes.length) { UI.toast('There are no notes to export yet.'); return false; }
    var meta = App.course.data().meta || {};
    var lines = ['# Notes: ' + (meta.title || 'AWS course'), '', 'Exported on ' + U.fmtDate(App.today(), { long: true }) + ' by ' + App.state.profile.name + '.', ''];
    notes.forEach(function (x) {
      lines.push('## ' + x.t.title, '');
      lines.push('_' + (x.t.module ? App.v.moduleName(x.t.module.id) + ' · ' : '') + 'edited ' + when(x.n.at) + '_', '');
      lines.push(x.n.text.replace(/\r\n/g, '\n').trim(), '');
    });
    U.download('aws-cloud-course-notes-' + App.today() + '.md', lines.join('\n'), 'text/markdown');
    UI.toast(U.plural(notes.length, 'note') + ' exported as Markdown.', { kind: 'ok' });
    return true;
  };

  function noteItem(n, q, redraw) {
    var t = titleOf(n.id);
    var text = h('div', { class: 'note-text' });
    function showText() {
      text.innerHTML = '';
      if (q) { var re = new RegExp('(' + q.split(/\s+/).filter(Boolean).map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')', 'gi'); text.innerHTML = U.esc(n.text).replace(re, '<mark>$1</mark>'); }
      else text.textContent = n.text;
    }
    showText();
    var actions = h('div', { class: 'row' });
    var li = h('li', { class: 'note stack-sm stack' },
      h('div', { class: 'row row-between' }, h('span', null, t.href ? h('a', { class: 'item-title', href: t.href }, t.title) : h('span', { class: 'item-title' }, t.title),
        h('span', { class: 'item-meta', style: 'display:block' }, (t.module ? App.v.moduleName(t.module.id) + ' · ' : '') + 'edited ' + when(n.at))), actions),
      text);
    function editMode() {
      var ta = h('textarea', { class: 'textarea', rows: '6', 'aria-label': 'Edit the note for ' + t.title });
      ta.value = n.text;
      text.replaceWith(ta);
      actions.innerHTML = '';
      actions.appendChild(UI.button('Save', { size: 'sm', kind: 'primary', onClick: function () { App.notes.set(n.id, ta.value); UI.toast('Note saved.', { kind: 'ok' }); redraw(); } }));
      actions.appendChild(UI.button('Cancel', { size: 'sm', onClick: redraw }));
      ta.focus();
    }
    actions.appendChild(UI.button('Edit', { size: 'sm', icon: 'edit', ariaLabel: 'Edit the note for ' + t.title, onClick: editMode }));
    actions.appendChild(UI.button('Delete', { size: 'sm', kind: 'ghost', icon: 'trash', ariaLabel: 'Delete the note for ' + t.title, onClick: function () {
      UI.confirm({ title: 'Delete this note?', body: 'The note for ' + t.title + ' will be removed from this device.', confirmLabel: 'Delete', danger: true }).then(function (ok) {
        if (!ok) return;
        var old = n.text;
        App.notes.set(n.id, '');
        redraw();
        UI.toast('Note deleted.', { action: { label: 'Undo', onClick: function () { App.notes.set(n.id, old); redraw(); } } });
      });
    } }));
    return li;
  }

  App.route('/notes', function (ctx) {
    var search = h('input', { class: 'input', type: 'search', id: 'notes-search', placeholder: 'Search your notes', autocomplete: 'off' });
    var list = h('div', { class: 'notes-list' });
    var count = h('p', { class: 'muted small', 'aria-live': 'polite' });
    function draw() {
      var q = search.value.trim();
      var words = q.toLowerCase().split(/\s+/).filter(Boolean);
      var all = App.notes.all();
      var shown = all.filter(function (n) {
        if (!words.length) return true;
        var hay = (n.text + ' ' + titleOf(n.id).title).toLowerCase();
        return words.every(function (w) { return hay.indexOf(w) >= 0; });
      });
      list.innerHTML = '';
      if (!all.length) {
        list.appendChild(UI.emptyState({ title: 'No notes yet', body: 'Each lesson has a notes box. What you write there is saved on this device and collected here, ready to search and export as Markdown.', actions: [{ label: 'Go to Learn', href: '#/learn', primary: true }] }));
        count.textContent = '';
        return;
      }
      count.textContent = words.length ? U.plural(shown.length, 'note') + ' match.' : U.plural(all.length, 'note') + ', newest first.';
      if (!shown.length) { list.appendChild(h('p', { class: 'muted' }, 'No notes match “' + q + '”.')); return; }
      list.appendChild(h('ul', { class: 'list card' }, shown.map(function (n) { return noteItem(n, q, draw); })));
    }
    search.addEventListener('input', U.debounce(draw, 120));
    ctx.el.appendChild(h('div', { class: 'notes stack-lg stack' },
      UI.pageHead({ eyebrow: 'Notes', title: 'Your notes', lede: 'Lesson notes from the whole course in one place.',
        actions: [UI.button('Export as Markdown', { icon: 'download', onClick: App.exportNotes })] }),
      h('div', { class: 'stack-sm stack' }, UI.field('Search notes', search), count),
      list));
    draw();
  }, { tab: 'more', title: 'Notes' });
})();
