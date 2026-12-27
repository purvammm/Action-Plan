/* Reference views, part 2 (BUILD-PROMPT A11 and B2; content shapes in docs/CONTENT-SCHEMA.md section 11).
   Routes:
     #/reference/service-map  AWS, Azure and Google Cloud by category (COURSE.serviceMap): a category filter
                              and a text search (?cat= and ?q= pre-fill them), a table with a sticky header in
                              its own scroll container, the notes, the checked date and the sources (new tab).
                              Narrow screens (the view under 760 px) get a card list instead. Printable.
     #/reference/commands     the CLI quick reference (COURSE.commands) grouped by service: a search box (?q=
                              pre-fills it, as App.href.command(cmd) links do), Copy per command, what it does
                              and links to the module and the lab.
     #/reference/adrs         the KiranaLoop architecture decision records (COURSE.adrs) with status badges
                              (superseded ones link to their successor), context, decision, consequences and
                              alternatives, and a link to the ADR template page. ?id=adr-003 scrolls to one.
   App.href.adr(id) builds the ADR links. No learner state is written here. */
(function () {
  'use strict';
  var h = U.h;

  App.href.adr = function (id) { return '#/reference/adrs' + (id ? '?id=' + encodeURIComponent(id) : ''); };

  // ---------------------------------------------------------------- shared helpers
  function arr(x) { return Array.isArray(x) ? x.filter(function (v) { return v != null && v !== ''; }) : x ? [x] : []; }
  function plain(md) {
    if (typeof MD !== 'undefined' && MD && MD.text) { try { return MD.text(String(md || ''), App.mdContext()); } catch (e) { /* fall back */ } }
    return U.stripMd(md);
  }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function words(s) { return norm(s).split(' ').filter(Boolean); }
  function isUrl(u) { return typeof u === 'string' && /^https?:\/\/[^\s"'<>]+$/i.test(u); }
  function ext(url, text) {
    return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text || url, h('span', { class: 'visually-hidden' }, ' (opens in a new tab)'));
  }
  function isoDay(s) { return /^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? String(s).slice(0, 10) : ''; }
  function day(s) { var d = isoDay(s); return d ? U.fmtDate(d) : String(s || ''); }
  function moduleLink(mid) {
    var m = mid ? App.course.module(mid) : null;
    if (m) return h('a', { href: App.href.module(m.id) }, 'Module ' + App.course.moduleNum(m) + ': ' + App.course.moduleTitle(m));
    return mid ? h('span', null, 'Module ' + App.course.moduleNum({ id: mid })) : null;
  }
  function emptyPage(ctx, title, lede, what) {
    ctx.el.appendChild(h('div', { class: 'stack-lg stack' }, UI.pageHead({ eyebrow: 'Reference', title: title, lede: lede }),
      UI.emptyState({ title: what + ' not in this build yet', body: 'This page fills in as soon as the content is added to the course. Everything else keeps working.',
        actions: [{ label: 'Reference', href: '#/reference', primary: true }, { label: 'Learn', href: '#/learn' }] })));
  }
  // Scrolls to a target after the router has placed the page (in-app links, bookmarks), but not on back or
  // forward and not when a saved scroll position is restored on reload.
  function jumpTo(ctx, el, focusEl) {
    if (!el || ctx.why === 'back' || ctx.why === 'refresh') return;
    if (ctx.why === 'initial' && App.state && App.state.ui && App.state.ui.scroll && App.state.ui.scroll[ctx.hash]) return;
    setTimeout(function () {
      if (!document.contains(el)) return;
      el.scrollIntoView({ block: 'start' });
      var f = focusEl || el;
      if (!f.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(f.tagName)) f.setAttribute('tabindex', '-1');
      try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); }
    }, 40);
  }
  // A labelled filter control (search box or select) inside .field.
  function searchInput(id, value, placeholder) {
    return h('input', { class: 'input', type: 'search', id: id, value: value || '', placeholder: placeholder || '', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  }

  // ---------------------------------------------------------------- #/reference/service-map
  // Link text for a source: the site, plus what the page covers (from its address).
  function srcLabel(url) {
    var host = '';
    var path = '';
    try { var u = new URL(url); host = u.hostname.replace(/^www\./, ''); path = u.pathname; } catch (e) { return url; }
    var seg = path.split('/').filter(Boolean).pop() || '';
    try { seg = decodeURIComponent(seg); } catch (e) { /* keep it encoded */ }
    seg = seg.replace(/\.(html?|md|aspx)$/i, '').replace(/[-_]+/g, ' ').trim();
    if (/learn\.microsoft\.com$/.test(host) && /\/aws-professional\//.test(path)) return 'Azure for AWS professionals: ' + (seg || 'overview');
    if (/cloud\.google\.com$/.test(host) && /service-comparison/.test(path)) return 'Google Cloud: AWS and Azure service comparison';
    var site = /learn\.microsoft\.com$/.test(host) ? 'Microsoft Learn' : /azure\.microsoft\.com$/.test(host) ? 'Microsoft Azure'
      : /cloud\.google\.com$/.test(host) ? 'Google Cloud' : /docs\.aws\.amazon\.com$/.test(host) ? 'AWS documentation' : /aws\.amazon\.com$/.test(host) ? 'AWS' : host;
    return seg ? site + ': ' + seg : site;
  }
  // Service names: one per line where a cell lists several ("A; B; C"), keeping the separators for readers.
  function names(s) {
    var parts = String(s || '').split(/;\s*/).filter(Boolean);
    return parts.map(function (x, i) { return h('span', { class: 'sm-name' }, x + (i < parts.length - 1 ? ';' : '')); });
  }
  function srcLine(r) {
    var links = arr(r.src).filter(isUrl);
    var kids = [];
    if (r.checked) kids.push(h('span', { class: 'sm-checked' }, 'Checked ', h('time', { datetime: isoDay(r.checked) || null }, day(r.checked))));
    if (links.length) {
      if (kids.length) kids.push(h('span', { 'aria-hidden': 'true' }, ' · '));
      kids.push(h('span', null, links.length === 1 ? 'Source: ' : 'Sources: ', links.map(function (u, k) { return [k ? ', ' : '', ext(u, srcLabel(u))]; })));
    }
    return kids.length ? h('p', { class: 'sm-src tiny' }, kids) : null;
  }

  App.route('/reference/service-map', function (ctx) {
    var rows = (App.course.data().serviceMap || []).filter(function (r) { return r && (r.aws || r.azure || r.gcp); });
    var title = 'AWS, Azure and Google Cloud service map';
    if (!rows.length) { emptyPage(ctx, title, 'Which Azure and Google Cloud services match each AWS service, and where they really differ.', 'The service map is'); return null; }
    var cats = [];
    var byCat = {};
    rows.forEach(function (r, i) { var c = r.cat || 'Other'; if (!byCat[c]) { byCat[c] = []; cats.push(c); } byCat[c].push(i); });
    var dates = [];
    rows.forEach(function (r) { var d = isoDay(r.checked); if (d && dates.indexOf(d) < 0) dates.push(d); });
    dates.sort();
    var checkedText = !dates.length ? '' : dates.length === 1 ? 'checked on ' + U.fmtDate(dates[0]) : 'checked between ' + U.fmtDate(dates[0]) + ' and ' + U.fmtDate(dates[dates.length - 1]);
    var hay = rows.map(function (r) { return norm([r.cat, r.aws, r.azure, r.gcp, plain(r.notes)].join(' ')); });

    var trs = [];
    var cards = [];
    var groups = {};
    var table = h('table', { class: 'tbl sm-table' },
      h('caption', null, 'AWS services by category with their Microsoft Azure and Google Cloud counterparts'),
      h('thead', null, h('tr', null, h('th', { scope: 'col', class: 'sm-col-aws' }, 'AWS'), h('th', { scope: 'col', class: 'sm-col-name' }, 'Microsoft Azure'),
        h('th', { scope: 'col', class: 'sm-col-name' }, 'Google Cloud'), h('th', { scope: 'col', class: 'sm-col-notes' }, 'Notes on real differences'))),
      cats.map(function (c) {
        var n1 = h('span', { class: 'sm-cat-n' });
        var tb = h('tbody', { class: 'sm-group' },
          h('tr', { class: 'sm-cat-row' }, h('th', { colspan: '4', scope: 'rowgroup', class: 'sm-cat' }, c, n1)),
          byCat[c].map(function (i) {
            var r = rows[i];
            var tr = h('tr', { class: 'sm-row', 'data-i': String(i) },
              h('th', { scope: 'row' }, names(r.aws)), h('td', null, names(r.azure)), h('td', null, names(r.gcp)),
              h('td', { class: 'sm-notes-cell' }, r.notes ? h('div', { class: 'sm-notes', html: App.md(r.notes) }) : null, srcLine(r)));
            trs[i] = tr;
            return tr;
          }));
        groups[c] = { tb: tb, n1: n1 };
        return tb;
      }));
    var tableWrap = h('div', { class: 'table-wrap sm-table-wrap', role: 'region', tabindex: '0', 'aria-label': 'Service map table (scrolls inside its own box)' }, table);
    var cardList = h('div', { class: 'sm-cards' }, cats.map(function (c, ci) {
      var gid = 'sm-cg-' + (ci + 1);
      var n2 = h('span', { class: 'sm-cat-n' });
      var sec = h('section', { class: 'sm-card-group', 'aria-labelledby': gid },
        h('h2', { id: gid, class: 'sm-card-cat' }, c, n2),
        h('ul', { class: 'sm-card-list' }, byCat[c].map(function (i) {
          var r = rows[i];
          var li = h('li', { class: 'card sm-card', 'data-i': String(i) },
            h('h3', { class: 'sm-card-aws' }, h('span', { class: 'sm-label' }, 'AWS', h('span', { class: 'visually-hidden' }, ': ')), h('span', { class: 'sm-card-name' }, names(r.aws))),
            h('dl', { class: 'sm-dl' },
              h('dt', null, 'Microsoft Azure'), h('dd', null, names(r.azure)),
              h('dt', null, 'Google Cloud'), h('dd', null, names(r.gcp)),
              r.notes ? h('dt', null, 'Notes') : null, r.notes ? h('dd', { class: 'sm-notes', html: App.md(r.notes) }) : null),
            srcLine(r));
          cards[i] = li;
          return li;
        })));
      groups[c].sec = sec;
      groups[c].n2 = n2;
      return sec;
    }));

    var wantCat = ctx.query && ctx.query.cat ? String(ctx.query.cat) : '';
    var sel = h('select', { class: 'select', id: 'sm-cat' }, h('option', { value: '' }, 'All categories (' + rows.length + ')'),
      cats.map(function (c) { return h('option', { value: c, selected: norm(c) === norm(wantCat) }, c + ' (' + byCat[c].length + ')'); }));
    var input = searchInput('sm-q', ctx.query && ctx.query.q, 'For example DynamoDB or zones');
    var count = h('p', { class: 'sm-count small', id: 'sm-count', role: 'status' });
    var clearBtn = UI.button('Clear filters', { size: 'sm', kind: 'ghost', icon: 'close', id: 'sm-clear', onClick: clear });
    var emptyBox = h('div', { class: 'empty empty-compact sm-empty', hidden: true }, h('p', null, 'No service matches these filters.'),
      h('div', { class: 'row' }, UI.button('Clear filters', { size: 'sm', onClick: clear })));
    function clear() { sel.value = ''; input.value = ''; apply(); input.focus(); }
    var announce = U.debounce(function (text) { count.textContent = text; }, 250);
    function apply() {
      var cat = sel.value;
      var ws = words(input.value);
      var shown = 0;
      var per = {};
      rows.forEach(function (r, i) {
        var c = r.cat || 'Other';
        var ok = (!cat || c === cat) && ws.every(function (w) { return hay[i].indexOf(w) >= 0; });
        trs[i].hidden = !ok;
        cards[i].hidden = !ok;
        if (ok) { shown += 1; per[c] = (per[c] || 0) + 1; }
      });
      cats.forEach(function (c) {
        var n = per[c] || 0;
        var g = groups[c];
        g.tb.hidden = !n;
        g.sec.hidden = !n;
        var t = ' · ' + (n === byCat[c].length ? U.plural(n, 'service') : n + ' of ' + byCat[c].length);
        g.n1.textContent = t;
        g.n2.textContent = t;
      });
      tableWrap.hidden = !shown;
      cardList.hidden = !shown;
      emptyBox.hidden = shown > 0;
      clearBtn.hidden = !cat && !ws.length;
      var text = shown === rows.length ? 'Showing all ' + U.plural(rows.length, 'service') + ' in ' + U.plural(cats.length, 'category', 'categories') + '.'
        : 'Showing ' + shown + ' of ' + U.plural(rows.length, 'service') + (cat ? ' in ' + cat : '') + (ws.length ? ' matching “' + input.value.trim() + '”' : '') + '.';
      count.setAttribute('data-shown', String(shown));
      if (count.textContent) announce(text); else count.textContent = text;
    }
    sel.addEventListener('change', apply);
    input.addEventListener('input', apply);
    input.addEventListener('keydown', function (e) { if (e.key === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; apply(); } });

    ctx.el.appendChild(h('div', { class: 'sm-page stack-lg stack' },
      UI.pageHead({ eyebrow: 'Reference', title: title,
        lede: U.plural(rows.length, 'AWS building block') + ' in ' + U.plural(cats.length, 'category', 'categories') + ' with their Microsoft Azure and Google Cloud counterparts' + (checkedText ? ', ' + checkedText : '') + ' against the official comparison pages. Names rarely map one to one: the notes say where they really differ.',
        actions: [UI.button('Print', { icon: 'print', onClick: function () { App.print('page'); } })] }),
      h('div', { class: 'card sm-controls' },
        h('div', { class: 'sm-filters' }, UI.field('Category', sel), UI.field('Search services and notes', input)),
        h('div', { class: 'row row-between sm-status' }, count, clearBtn)),
      emptyBox, tableWrap, cardList));
    apply();
    return null;
  }, { tab: 'more', wide: true });

  // ---------------------------------------------------------------- #/reference/commands
  function hl(code) { return typeof HL !== 'undefined' && HL && HL.highlight ? HL.highlight(String(code), 'bash') : U.esc(String(code)); }
  // The shell's icon set has no copy glyph; this is the one the code blocks use (src/app/43-blocks.js).
  function copyIcon() {
    return UI.svgFrom('<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M9 9.5A1.5 1.5 0 0 1 10.5 8h8A1.5 1.5 0 0 1 20 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5zM15 8V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H9"/></svg>');
  }
  function labOf(c) {
    var m = /^(m\d+)-lab$/.exec(String(c.lab || ''));
    var mod = m ? App.course.module(m[1]) : null;
    return mod && mod.lab ? { mid: mod.id, lab: mod.lab } : null;
  }

  App.route('/reference/commands', function (ctx) {
    var list = (App.course.data().commands || []).filter(function (c) { return c && c.cmd; });
    var title = 'CLI command reference';
    if (!list.length) { emptyPage(ctx, title, 'The AWS CLI commands the labs use, grouped by service.', 'The command reference is'); return null; }
    var q0 = ctx.query && ctx.query.q ? String(ctx.query.q) : '';
    var order = [];
    var byGroup = {};
    list.forEach(function (c, i) { var g = c.group || 'Other'; if (!byGroup[g]) { byGroup[g] = []; order.push(g); } byGroup[g].push(i); });
    var items = [];
    var hay = list.map(function (c) {
      var lb = labOf(c);
      var mod = c.module ? App.course.module(c.module) : null;
      return norm([c.cmd, c.group, plain(c.what), mod ? App.course.moduleTitle(mod) : '', lb ? lb.lab.title : ''].join(' '));
    });
    var target = -1;
    list.forEach(function (c, i) { if (target < 0 && q0 && norm(c.cmd) === norm(q0)) target = i; });

    function item(c, i) {
      var cid = 'cmd-' + (i + 1);
      var codeId = cid + '-code';
      var copyBtn = h('button', { type: 'button', class: 'btn btn-sm cmd-copy', 'aria-describedby': codeId }, copyIcon(), h('span', { class: 'cmd-copy-label' }, 'Copy'), h('span', { class: 'visually-hidden' }, ' command'));
      copyBtn.addEventListener('click', function () {
        var label = copyBtn.querySelector('.cmd-copy-label');
        var pr;
        try { pr = U.copyText(c.cmd); } catch (e) { pr = Promise.reject(e); }
        Promise.resolve(pr).then(function () {
          label.textContent = 'Copied';
          setTimeout(function () { label.textContent = 'Copy'; }, 1600);
          App.toast('Command copied to the clipboard.', { kind: 'ok' });
        }, function () { App.toast('Could not copy. Select the command and press Ctrl+C.', { kind: 'warn' }); });
      });
      var lb = labOf(c);
      var links = [];
      if (c.module) links.push(h('span', null, 'Taught in ', moduleLink(c.module)));
      if (lb) links.push(h('span', null, 'Lab: ', h('a', { href: App.href.lab(lb.mid) }, lb.lab.title || 'the module lab')));
      var li = h('li', { class: 'card cmd-item' + (i === target ? ' is-target' : ''), id: cid },
        h('div', { class: 'cmd-line' },
          h('pre', { class: 'cmd-pre' }, h('span', { class: 'cmd-prompt', 'aria-hidden': 'true' }, '$ '), h('code', { class: 'hl', id: codeId, 'data-lang': 'bash', html: hl(c.cmd) })),
          copyBtn),
        c.what ? h('div', { class: 'cmd-what', html: App.md(c.what) }) : null,
        links.length ? h('p', { class: 'cmd-links small' }, links.map(function (x, k) { return [k ? h('span', { class: 'cmd-sep', 'aria-hidden': 'true' }, ' · ') : null, x]; })) : null);
      items[i] = li;
      return li;
    }
    var sections = {};
    var groupEls = order.map(function (g, gi) {
      var gid = 'cmd-g-' + (gi + 1);
      var n = h('span', { class: 'cmd-n muted' });
      var sec = h('section', { class: 'cmd-group', 'aria-labelledby': gid },
        h('h2', { id: gid, class: 'cmd-group-title' }, g, n),
        h('ul', { class: 'cmd-list' }, byGroup[g].map(function (i) { return item(list[i], i); })));
      sections[g] = { sec: sec, n: n, id: gid };
      return sec;
    });

    var input = searchInput('cmd-q', q0, 'For example s3api or dlq');
    var count = h('p', { class: 'cmd-count small', id: 'cmd-count', role: 'status' });
    var clearBtn = UI.button('Clear', { size: 'sm', kind: 'ghost', icon: 'close', id: 'cmd-clear', onClick: function () { input.value = ''; apply(); input.focus(); } });
    var emptyBox = h('div', { class: 'empty empty-compact cmd-empty', hidden: true }, h('p', null, 'No command matches this search. Try one word, such as a service name.'));
    var announce = U.debounce(function (text) { count.textContent = text; }, 250);
    var tocSoon = U.debounce(function (toc) { if (document.contains(input)) App.onThisPage(toc); }, 200);
    function apply(first) {
      var ws = words(input.value);
      var shown = 0;
      var toc = [];
      order.forEach(function (g) {
        var n = 0;
        byGroup[g].forEach(function (i) {
          var ok = ws.every(function (w) { return hay[i].indexOf(w) >= 0; });
          items[i].hidden = !ok;
          if (ok) n += 1;
        });
        var s = sections[g];
        s.sec.hidden = !n;
        s.n.textContent = ' · ' + (n === byGroup[g].length ? U.plural(n, 'command') : n + ' of ' + byGroup[g].length);
        if (n) toc.push({ id: s.id, text: g, level: 2 });
        shown += n;
      });
      emptyBox.hidden = shown > 0;
      clearBtn.hidden = !ws.length;
      var text = shown === list.length ? U.plural(list.length, 'command') + ' in ' + U.plural(order.length, 'group') + '.'
        : 'Showing ' + shown + ' of ' + U.plural(list.length, 'command') + ' matching “' + input.value.trim() + '”.';
      count.setAttribute('data-shown', String(shown));
      if (first === true) { count.textContent = text; App.onThisPage(toc); } else { announce(text); tocSoon(toc); }
    }
    input.addEventListener('input', apply);
    input.addEventListener('keydown', function (e) { if (e.key === 'Escape' && input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; apply(); } });

    var sheet = (App.course.data().cheatsheets || []).filter(function (s) { return s && s.id === 'cli'; })[0];
    ctx.el.appendChild(h('div', { class: 'cmd-page stack-lg stack' },
      UI.pageHead({ eyebrow: 'Reference', title: title,
        lede: U.plural(list.length, 'AWS CLI command') + ' from the labs, grouped by service: what each one does, where the course teaches it and the lab that uses it. Every command is for bash in WSL 2.',
        actions: sheet ? [UI.button('Printable CLI cheat sheet', { href: App.href.cheatsheet('cli'), icon: 'print' })] : [] }),
      h('div', { class: 'card cmd-controls stack-sm stack' }, UI.field('Search commands', input, 'Matches the command, what it does, its group and the lesson or lab that uses it.'),
        h('div', { class: 'row row-between' }, count, clearBtn)),
      emptyBox, groupEls));
    apply(true);
    if (target >= 0) jumpTo(ctx, items[target], items[target].querySelector('.cmd-copy'));
    return null;
  }, { tab: 'more', title: 'CLI commands' });

  // ---------------------------------------------------------------- #/reference/adrs
  function adrLabel(id) { return String(id || '').toUpperCase(); }
  function successorOf(a) { var m = /superseded\s+by\s+(adr-\d+)/i.exec(String(a.status || '')); return m ? m[1].toLowerCase() : null; }
  function statusBadge(status) {
    var s = String(status || 'Status not given');
    if (/^accepted/i.test(s)) return UI.badge(s, 'ok', 'check');
    if (/^superseded/i.test(s)) return UI.badge('Superseded', 'warn', 'skip');
    if (/^(proposed|draft)/i.test(s)) return UI.badge(s, 'info', 'clock');
    if (/^(deprecated|rejected)/i.test(s)) return UI.badge(s, 'bad', 'close');
    return UI.badge(s, 'muted', 'info');
  }

  App.route('/reference/adrs', function (ctx) {
    var C = App.course.data();
    var adrs = (C.adrs || []).filter(function (a) { return a && a.id; }).slice().sort(function (a, b) { return String(a.id).localeCompare(String(b.id)); });
    var tpl = (C.pages || []).filter(function (p) { return p && p.id === 'adr-template'; })[0];
    var tplBtn = tpl ? UI.button('ADR template', { href: App.href.page('adr-template'), icon: 'notes', id: 'adr-template-link' }) : null;
    var title = 'Architecture decision records';
    if (!adrs.length) {
      emptyPage(ctx, title, 'The KiranaLoop decisions written during the course.', 'The decision records are');
      if (tplBtn) ctx.el.querySelector('.page-head').appendChild(h('div', { class: 'page-actions' }, tplBtn));
      return null;
    }
    var byId = {};
    adrs.forEach(function (a) { byId[String(a.id).toLowerCase()] = a; });
    // newer id -> the ids it supersedes, from "Superseded by adr-007" on the old record or "supersedes adr-003" on the new one
    var supersedes = {};
    function linkPair(newer, older) { var l = supersedes[newer] || (supersedes[newer] = []); if (l.indexOf(older) < 0) l.push(older); }
    adrs.forEach(function (a) {
      var id = String(a.id).toLowerCase();
      var s = successorOf(a);
      if (s) linkPair(s, id);
      var m = /supersedes\s+(adr-\d+)/i.exec(String(a.status || ''));
      if (m) linkPair(id, m[1].toLowerCase());
    });
    var want = ctx.query && ctx.query.id ? String(ctx.query.id).toLowerCase().trim() : '';
    var target = want && byId[want] ? want : '';
    function adrRef(id) {
      var x = byId[id];
      return h('a', { href: App.href.adr(id) }, adrLabel(id) + (x && x.title ? ': ' + x.title : ''));
    }
    var toc = [];
    var articles = adrs.map(function (a) {
      var id = String(a.id).toLowerCase();
      var hid = id + '-h';
      var succ = successorOf(a);
      var preds = supersedes[id] || [];
      toc.push({ id: id, text: adrLabel(id) + (a.title ? ': ' + a.title : ''), level: 2 });
      var when = a.date ? h('time', { datetime: isoDay(a.date) || null }, day(a.date)) : null;
      var where = a.module ? moduleLink(a.module) : null;
      var meta = when || where ? h('p', { class: 'small muted adr-meta' }, 'Decided', when ? [' ', when] : null, where ? [' in ', where] : null) : null;
      var part = function (name, md, cls) { return md ? h('section', { class: 'adr-part ' + (cls || '') }, h('h3', null, name), h('div', { class: 'prose', html: App.md(md) })) : null; };
      var alts = arr(a.alternatives);
      return h('article', { class: 'card adr' + (succ || /^superseded/i.test(String(a.status || '')) ? ' is-superseded' : '') + (id === target ? ' is-target' : ''), id: id, 'aria-labelledby': hid },
        h('p', { class: 'eyebrow' }, adrLabel(id)),
        h('h2', { class: 'adr-title', id: hid }, a.title || adrLabel(id)),
        h('div', { class: 'adr-status row' }, statusBadge(a.status), succ ? h('span', { class: 'small adr-succ' }, 'Superseded by ', adrRef(succ)) : null),
        preds.length ? h('p', { class: 'small adr-preds' }, 'Supersedes ', preds.map(function (pid, k) { return [k ? ', ' : '', adrRef(pid)]; })) : null,
        meta,
        part('Context', a.context), part('Decision', a.decision, 'adr-decision'), part('Consequences', a.consequences),
        alts.length ? h('section', { class: 'adr-part' }, h('h3', null, 'Alternatives considered'),
          h('ul', { class: 'prose adr-alts' }, alts.map(function (x) { return h('li', { html: App.mdInline(String(x)) }); }))) : null);
    });
    var index = h('nav', { class: 'card adr-index', 'aria-labelledby': 'adr-index-h' },
      h('h2', { id: 'adr-index-h', class: 'adr-index-title' }, 'All decisions'),
      h('ol', { class: 'adr-index-list' }, adrs.map(function (a) {
        var id = String(a.id).toLowerCase();
        return h('li', null, h('a', { href: App.href.adr(id), 'aria-current': id === target ? 'true' : null }, adrLabel(id) + ': ' + (a.title || '')), ' ', statusBadge(a.status));
      })));
    var accepted = adrs.filter(function (a) { return /^accepted/i.test(String(a.status || '')); }).length;
    ctx.el.appendChild(h('div', { class: 'adr-page stack-lg stack' },
      UI.pageHead({ eyebrow: 'Reference', title: title,
        lede: U.plural(adrs.length, 'KiranaLoop decision') + ' recorded as the course builds the platform' + (accepted ? ', ' + accepted + ' of them accepted' : '') + '. Each one gives the context, the decision, its consequences and the alternatives considered.',
        actions: tplBtn ? [tplBtn] : [] }),
      want && !target ? h('div', { class: 'card card-tint adr-missing', role: 'note' }, h('p', null, 'There is no decision record "' + want + '" in this build. The list below has every record.')) : null,
      index, h('div', { class: 'adr-list stack' }, articles)));
    App.onThisPage(toc);
    if (target) { var el = document.getElementById(target); jumpTo(ctx, el, el && el.querySelector('h2')); }
    return null;
  }, { tab: 'more', title: 'Architecture decision records' });
})();
