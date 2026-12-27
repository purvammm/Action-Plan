/* Portfolio projects (BUILD-PROMPT A9 and B2; content shape in docs/CONTENT-SCHEMA.md section 11).
   Routes:
     #/projects      replaces the core index view: a card per project with its problem (first sentence),
                     modules, milestone progress, acceptance count, last self-score and a link.
     #/projects/:id  the project page: problem, required features, stack, milestones by module (each with its
                     items as a checklist and a link to that module's lab), acceptance criteria as a checklist,
                     stretch goals, what to publish, the README template (rendered, with Copy and a .md download
                     built in the browser), the resume bullet templates (Copy; their [N]-style blanks stay
                     visible and are marked), and the scoring rubric with a saved self-score. Printable.
   State (documented APIs only):
     App.checks 'project:<id>:m<n>'     ticked item indexes of milestone n (n from 1, content order)
     App.checks 'project:<id>:acceptance'
     App.attempts.record('project', <id>, { scores: [level 1-4 per criterion], total, max })   last 5 kept */
(function () {
  'use strict';
  var h = U.h;

  // ---------------------------------------------------------------- data helpers
  function projects() { return (App.course.data().projects || []).filter(function (p) { return p && p.id; }); }
  function findProject(id) {
    var want = String(id || '').toLowerCase();
    return projects().filter(function (p) { return String(p.id).toLowerCase() === want; })[0] || null;
  }
  function arr(x) {
    if (x == null || x === '') return [];
    return (Array.isArray(x) ? x : [x]).filter(function (v) { return v != null && v !== ''; });
  }
  // List items are md strings; tolerate { text } objects so nothing renders as "[object Object]".
  function txt(x) {
    if (x == null) return '';
    if (typeof x !== 'object') return String(x);
    return String(x.text || x.md || x.title || x.label || x.name || '');
  }
  function plain(md) {
    if (typeof MD !== 'undefined' && MD && MD.text) { try { return MD.text(String(md || ''), App.mdContext()); } catch (e) { /* fall back */ } }
    return U.stripMd(md);
  }
  function msKey(pid, i) { return 'project:' + pid + ':m' + (i + 1); }
  function accKey(pid) { return 'project:' + pid + ':acceptance'; }
  // Ticked indexes that still point at an item (content can shrink after a learner ticked).
  function ticked(key, n) { return App.checks.list(key).filter(function (i) { return i < n; }).length; }
  function joinAnd(list) { return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]; }
  function modNum(id) { return App.course.moduleNum(App.course.module(id) || { id: id }); }
  function moduleIds(p) {
    var ids = arr(p.modules).map(String);
    if (!ids.length) arr(p.milestones).forEach(function (m) { if (m && m.module && ids.indexOf(m.module) < 0) ids.push(m.module); });
    return ids;
  }
  function modulesText(p) {
    var nums = moduleIds(p).map(modNum).filter(Boolean);
    return nums.length ? (nums.length === 1 ? 'Module ' : 'Modules ') + joinAnd(nums.map(String)) : '';
  }
  // Criteria that can be scored: a name and at least one level.
  function criteria(p) { return arr(p.rubric).filter(function (c) { return c && typeof c === 'object' && (c.criterion || c.title) && arr(c.levels).length; }); }

  function progress(p) {
    var ms = arr(p.milestones).map(function (m, i) {
      var n = arr(m && m.items).length;
      return { m: m || {}, i: i, total: n, done: ticked(msKey(p.id, i), n) };
    });
    var accN = arr(p.acceptance).length;
    var out = { ms: ms, total: 0, done: 0, accTotal: accN, accDone: ticked(accKey(p.id), accN), last: App.attempts.last('project', p.id) };
    ms.forEach(function (x) { out.total += x.total; out.done += x.done; });
    return out;
  }
  // Icon and word (never colour alone); 'open' falls back to the shell's not-started look.
  function msStatus(x) {
    if (x.total && x.done === x.total) return UI.statusLabel('done', 'Done');
    return x.done ? UI.statusLabel('partial', 'In progress') : UI.statusLabel('open', 'Not started');
  }
  function shortDate(iso) { return iso ? U.fmtDate(String(iso).slice(0, 10)) : ''; }
  // The card shows the first sentence of the problem (the page shows all of it); the whole first paragraph
  // when a cut would split inline code, bold text, a token or a link.
  function firstSentence(md) {
    var para = String(md || '').trim().split(/\n\s*\n/)[0];
    var re = /[.!?](?=\s+[A-Z("\u201c])/g;
    var m;
    while ((m = re.exec(para))) {
      if (m.index < 40) continue;
      var cut = para.slice(0, m.index + 1);
      if ((cut.match(/`/g) || []).length % 2 === 0 && (cut.match(/\*\*/g) || []).length % 2 === 0 && !/\{\{[^}]*$/.test(cut) && !/\[[^\]]*$/.test(cut)) return cut;
    }
    return para;
  }
  function scoreText(last) {
    if (!last || !last.max) return '';
    return 'Self-score ' + last.total + ' of ' + last.max + (last.at ? ' on ' + shortDate(last.at) : '');
  }

  // ---------------------------------------------------------------- copy, README text and blanks
  function copy(text, okMsg) {
    var pr;
    try { pr = U.copyText(text); } catch (e) { pr = Promise.reject(e); }
    Promise.resolve(pr).then(function () { App.toast(okMsg || 'Copied to the clipboard.', { kind: 'ok' }); },
      function () { App.toast('Could not copy. Select the text and press Ctrl+C.', { kind: 'warn' }); });
  }
  // Runs fn on every line outside fenced code blocks (``` or ~~~).
  function mapLines(md, fn) {
    var fence = null;
    return String(md == null ? '' : md).replace(/\r\n?/g, '\n').split('\n').map(function (l) {
      var f = /^ {0,3}(`{3,}|~{3,})/.exec(l);
      if (f) { if (!fence) fence = f[1].charAt(0); else if (f[1].charAt(0) === fence) fence = null; return l; }
      return fence ? l : fn(l);
    }).join('\n');
  }
  // The renderer draws #, ## and ### as h3 and deeper headings as h4. Inside the page the template sits
  // under an h2, so its top heading level becomes h3 and every deeper level h4 (the outline stays intact).
  function shiftHeadings(md) {
    var levels = [];
    mapLines(md, function (l) { var m = /^ {0,3}(#{1,6})[ \t]+\S/.exec(l); if (m && levels.indexOf(m[1].length) < 0) levels.push(m[1].length); return l; });
    if (!levels.length) return String(md || '');
    var top = Math.min.apply(null, levels);
    return mapLines(md, function (l) {
      var m = /^( {0,3})(#{1,6})([ \t]+\S.*)$/.exec(l);
      return m ? m[1] + (m[2].length === top ? '###' : '####') + m[3] : l;
    });
  }
  // What Copy and Download give the learner: the template as Markdown with the course's tokens resolved to
  // text ({{price:…}} becomes "USD … per …") and in-app links reduced to their text.
  function readmeText(src) {
    var s = mapLines(src, function (l) {
      return l.replace(/\{\{[a-z][a-z-]*:[^{}]*\}\}/g, function (tok) { var t = plain(tok); return t || tok; })
        .replace(/\[([^\]\n]+)\]\(#\/[^)\s]*\)/g, '$1');
    });
    return s.replace(/\s+$/, '') + '\n';
  }
  var BLANK = /\[[A-Z][A-Za-z0-9]{0,2}\]/g;
  function countBlanks(s) { return (String(s).match(BLANK) || []).length; }
  // Wraps the [N]-style blanks of rendered text in a marked span (the brackets stay, so it is not colour alone).
  function markBlanks(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var s = node.nodeValue;
      BLANK.lastIndex = 0;
      if (!BLANK.test(s)) return;
      BLANK.lastIndex = 0;
      var frag = document.createDocumentFragment();
      var last = 0;
      var m;
      while ((m = BLANK.exec(s))) {
        if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
        frag.appendChild(h('span', { class: 'pj-blank' }, m[0]));
        last = m.index + m[0].length;
      }
      if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }
  function hiddenText(t) { return h('span', { class: 'visually-hidden' }, t); }
  // The shell's icon set has no copy glyph; this is the one the code blocks use (src/app/43-blocks.js).
  function copyIcon() {
    return UI.svgFrom('<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M9 9.5A1.5 1.5 0 0 1 10.5 8h8A1.5 1.5 0 0 1 20 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5zM15 8V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H9"/></svg>');
  }

  // ---------------------------------------------------------------- #/projects (index)
  function card(p) {
    var pr = progress(p);
    var href = App.href.project(p.id);
    var tid = 'pj-card-' + U.slug(p.id);
    var title = p.title || String(p.id).toUpperCase();
    var meta = [pr.accTotal ? 'Acceptance: ' + pr.accDone + ' of ' + pr.accTotal + ' met' : null,
      criteria(p).length ? (scoreText(pr.last) || 'Not self-scored yet') : null].filter(Boolean).join(' · ');
    return h('article', { class: 'card pj-card stack-sm stack', 'aria-labelledby': tid, 'data-project': p.id },
      h('p', { class: 'eyebrow' }, [String(p.id).toUpperCase(), modulesText(p)].filter(Boolean).join(' · ')),
      h('h2', { class: 'pj-card-title', id: tid }, h('a', { href: href }, title)),
      p.problem ? h('div', { class: 'pj-card-problem small', html: App.md(firstSentence(txt(p.problem))) }) : null,
      pr.total ? UI.progressBar(pr.done / pr.total, { label: 'Milestone items ticked', text: pr.done + ' of ' + pr.total, small: true, ok: pr.done === pr.total }) : null,
      pr.ms.length ? h('ul', { class: 'pj-mini', 'aria-label': 'Milestones' }, pr.ms.map(function (x) {
        return h('li', null, h('span', { class: 'pj-mini-name' }, txt(x.m.title) || 'Module ' + modNum(x.m.module)),
          h('span', { class: 'pj-mini-st' }, msStatus(x), x.total ? h('span', { class: 'tiny muted' }, x.done + '/' + x.total) : null));
      })) : null,
      meta ? h('p', { class: 'small muted' }, meta) : null,
      h('div', { class: 'row pj-card-foot' }, h('a', { class: 'btn btn-primary btn-sm', href: href }, UI.icon('projects'), 'Open the project', hiddenText(': ' + title))));
  }

  App.route('/projects', function (ctx) {
    var list = projects();
    var body = list.length ? h('div', { class: 'pj-cards' }, list.map(card))
      : UI.emptyState({ title: 'The projects are not in this build yet', body: 'They appear here when their content is added to the course. The labs already build the pieces: each lab is a milestone of one project.',
        actions: [{ label: 'Learn', href: '#/learn', primary: true }, { label: 'Practice', href: '#/practice' }] });
    ctx.el.appendChild(h('div', { class: 'pj-index stack-lg stack' },
      UI.pageHead({ eyebrow: 'Projects', title: 'Portfolio projects',
        lede: (list.length ? U.plural(list.length, 'project') + (list.length === 1 ? ' that grows' : ' that grow') + ' out of the labs. ' : '') + 'Each lab is a milestone, so the course leaves you with work you can show an interviewer.' }),
      body));
    return null;
  }, { tab: 'more', title: 'Projects' });

  // ---------------------------------------------------------------- #/projects/:id (one project)
  function checklist(key, items, base, onChange) {
    return h('ul', { class: 'pj-checks' }, items.map(function (it, j) {
      var id = base + '-' + j;
      var cb = h('input', { type: 'checkbox', id: id, checked: App.checks.get(key, j) });
      cb.addEventListener('change', function () { App.checks.set(key, j, cb.checked); onChange(j, cb.checked); });
      return h('li', { class: 'pj-check' }, cb, h('label', { for: id, html: App.mdInline(txt(it)) }));
    }));
  }

  function milestoneCard(p, m, i, changed) {
    m = m || {};
    var items = arr(m.items);
    var key = msKey(p.id, i);
    var mod = m.module ? App.course.module(m.module) : null;
    var lab = mod && mod.lab ? mod.lab : null;
    var base = 'pj-' + U.slug(p.id) + '-m' + (i + 1);
    var status = h('span', { class: 'pj-ms-status' });
    var tally = h('p', { class: 'small muted pj-tally', 'aria-live': 'polite' });
    function draw() {
      var x = { total: items.length, done: ticked(key, items.length) };
      status.innerHTML = '';
      status.appendChild(msStatus(x));
      tally.textContent = items.length ? x.done + ' of ' + U.plural(items.length, 'item') + ' done' : '';
    }
    draw();
    var labSteps = lab ? arr(lab.steps).length : 0;
    var links = [];
    if (mod) links.push(h('a', { href: App.href.module(mod.id) }, 'Module ' + App.course.moduleNum(mod) + ': ' + App.course.moduleTitle(mod)));
    if (lab) links.push(h('a', { href: App.href.lab(mod.id), class: 'pj-lab-link' }, UI.icon('lab'), 'Lab: ' + (lab.title || 'hands-on lab')));
    if (lab && labSteps) links.push(h('span', { class: 'muted' }, App.checks.count('lab:' + lab.id) + ' of ' + labSteps + ' lab steps ticked'));
    var eyebrow = 'Milestone ' + (i + 1) + (m.module ? ' · Module ' + modNum(m.module) : '');
    return h('article', { class: 'card pj-ms stack-sm stack', id: base, 'aria-labelledby': base + '-h' },
      h('div', { class: 'pj-ms-head' }, h('div', { class: 'grow' }, h('p', { class: 'eyebrow' }, eyebrow),
        h('h3', { id: base + '-h', class: 'pj-ms-title' }, txt(m.title) || 'Module ' + modNum(m.module))), status),
      links.length ? h('p', { class: 'small pj-ms-links' }, links.map(function (x, k) { return [k ? h('span', { class: 'pj-sep', 'aria-hidden': 'true' }, ' · ') : null, x]; })) : null,
      items.length ? checklist(key, items, base, function (j, on) {
        draw();
        changed();
        if (on && ticked(key, items.length) === items.length) UI.announce('Milestone ' + (i + 1) + ' complete.');
      }) : h('p', { class: 'small muted' }, 'This milestone has no checklist items.'),
      tally);
  }

  function readmeBlock(p) {
    var src = txt(p.readme);
    if (!src.trim()) return null;
    var file = U.slug(p.id) + '-README.md';
    var source = readmeText(src);
    return h('div', { class: 'stack' },
      h('p', { class: 'small muted' }, 'Start your repository\'s README from this template, then replace the example numbers with your own measurements.'),
      h('div', { class: 'row pj-readme-tools' },
        h('button', { type: 'button', class: 'btn', id: 'pj-readme-copy', onclick: function () { copy(source, 'README template copied as Markdown.'); } }, copyIcon(), 'Copy Markdown'),
        UI.button('Download ' + file, { icon: 'download', kind: 'primary', id: 'pj-readme-download', onClick: function () {
          U.download(file, source, 'text/markdown;charset=utf-8');
          UI.announce('Downloading ' + file + '.');
        } })),
      h('div', { class: 'card pj-readme-doc', html: App.md(shiftHeadings(src), { idPrefix: 'pj-readme' }) }),
      h('details', { class: 'pj-readme-src no-print' }, h('summary', null, 'Show the Markdown source'),
        h('pre', { class: 'md-pre', tabindex: '0', 'aria-label': 'README template, Markdown source' }, h('code', null, source))));
  }

  function bulletsBlock(p) {
    var list = arr(p.bullets);
    if (!list.length) return null;
    return h('div', { class: 'stack' },
      h('p', { class: 'small muted' }, 'Each blank such as ', h('span', { class: 'pj-blank' }, '[N]'), ' is for a number you measured yourself. Fill every blank before the bullet goes on your resume.'),
      h('ol', { class: 'pj-bullets' }, list.map(function (b, i) {
        var id = 'pj-bullet-' + (i + 1);
        var text = h('p', { class: 'pj-bullet-text', id: id, html: App.mdInline(txt(b)) });
        markBlanks(text);
        var n = countBlanks(plain(txt(b)));
        var btn = h('button', { type: 'button', class: 'btn btn-sm pj-copy', 'aria-describedby': id }, copyIcon(), 'Copy', hiddenText(' bullet ' + (i + 1)));
        btn.addEventListener('click', function () { copy(plain(txt(b)), 'Bullet ' + (i + 1) + ' copied. Fill its blanks before you use it.'); });
        return h('li', { class: 'card pj-bullet' }, h('div', { class: 'pj-bullet-main' }, text, n ? h('p', { class: 'tiny muted' }, U.plural(n, 'blank') + ' to fill') : null), btn);
      })));
  }

  // Level texts may carry their own number ('1 No README', '2. …'); it is dropped only when every level of
  // the criterion starts with its own number in order, so a description such as '4 or more alarms' stays whole.
  var LEVEL_NO = /^\s*(\d)(?!\d)\s*(?:[.:)\u2013\u2014-]\s*)?(?=\S)/;
  function numbered(levels) {
    return levels.length > 1 && levels.every(function (lv, li) { var m = LEVEL_NO.exec(txt(lv)); return m && +m[1] === li + 1; });
  }
  function levelText(lv, strip) {
    var s = txt(lv);
    var m = strip ? LEVEL_NO.exec(s) : null;
    return m ? s.slice(m[0].length) : s;
  }

  function rubricBlock(p, changed) {
    var crit = criteria(p);
    if (!crit.length) return null;
    var base = 'pj-' + U.slug(p.id) + '-r';
    var last = App.attempts.last('project', p.id);
    var groups = crit.map(function (c, ci) {
      var levels = arr(c.levels);
      var strip = numbered(levels);
      var name = base + ci;
      var fs = h('fieldset', { class: 'pj-crit' },
        h('legend', { class: 'pj-crit-name' }, txt(c.criterion || c.title)),
        h('div', { class: 'pj-levels' }, levels.map(function (lv, li) {
          var inp = h('input', { type: 'radio', name: name, value: String(li + 1), checked: !!(last && last.scores && last.scores[ci] === li + 1) });
          return h('label', { class: 'choice pj-level' }, inp, h('span', { class: 'pj-level-body' }, h('span', { class: 'choice-title' }, 'Level ' + (li + 1)),
            h('span', { class: 'choice-sub', html: App.mdInline(levelText(lv, strip)) })));
        })));
      return { el: h('div', { class: 'card pj-crit-card' }, fs), fs: fs, n: levels.length };
    });
    var max = groups.reduce(function (s, g) { return s + g.n; }, 0);
    var live = h('p', { class: 'small pj-rubric-now', 'aria-live': 'polite' });
    var msg = h('p', { class: 'small pj-rubric-msg', role: 'status' });
    var hist = h('div', { class: 'pj-history' });
    function scores() { return groups.map(function (g) { var c = g.fs.querySelector('input:checked'); return c ? parseInt(c.value, 10) : 0; }); }
    function drawNow() {
      var s = scores();
      var open = s.filter(function (x) { return !x; }).length;
      var total = s.reduce(function (a, b) { return a + b; }, 0);
      live.textContent = open === s.length ? 'Choose one level for each criterion.' : 'Your choice: ' + total + ' of ' + max + (open ? ' (' + U.plural(open, 'criterion', 'criteria') + ' still to score)' : '') + '.';
    }
    function drawHistory() {
      var list = App.attempts.list('project', p.id).slice().reverse();
      hist.innerHTML = '';
      if (!list.length) { hist.appendChild(h('p', { class: 'small muted' }, 'No self-score saved yet. Score yourself at each milestone and watch the total rise.')); return; }
      hist.appendChild(h('h3', { class: 'pj-history-title' }, 'Your saved self-scores'));
      hist.appendChild(h('ul', { class: 'list card pj-history-list' }, list.map(function (a) {
        var detail = crit.map(function (c, ci) { return txt(c.criterion || c.title) + ' ' + ((a.scores && a.scores[ci]) || '–'); }).join(' · ');
        return h('li', null, h('p', { class: 'item-title' }, (a.total != null ? a.total : '–') + ' of ' + (a.max || max), h('span', { class: 'muted small' }, ' · ' + shortDate(a.at))),
          h('p', { class: 'small muted' }, detail));
      })));
    }
    var form = h('form', { class: 'pj-rubric stack', 'aria-label': 'Self-score with the rubric' }, groups.map(function (g) { return g.el; }), live,
      h('div', { class: 'row' }, UI.button('Save self-score', { kind: 'primary', icon: 'check', id: 'pj-rubric-save', type: 'submit' }), msg));
    form.addEventListener('change', drawNow);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var s = scores();
      var open = s.indexOf(0);
      if (open >= 0) {
        msg.textContent = 'Choose a level for every criterion first: ' + U.plural(s.filter(function (x) { return !x; }).length, 'criterion is', 'criteria are') + ' not scored.';
        var first = groups[open].fs.querySelector('input');
        if (first) first.focus();
        return;
      }
      var total = s.reduce(function (a, b) { return a + b; }, 0);
      App.attempts.record('project', p.id, { scores: s, total: total, max: max });
      msg.textContent = 'Saved: ' + total + ' of ' + max + '.';
      drawHistory();
      changed();
    });
    drawNow();
    drawHistory();
    return h('div', { class: 'stack' },
      h('p', { class: 'small muted' }, 'Level 1 is the weakest and level 4 the strongest. Score the work as a reviewer would, from the evidence you can show; the last 5 self-scores are kept on this device.'),
      form, hist);
  }

  function simpleList(items, cls) {
    return h('ul', { class: 'pj-list ' + (cls || '') }, items.map(function (x) { return h('li', { html: App.mdInline(txt(x)) }); }));
  }

  App.route('/projects/:id', function (ctx) {
    var p = findProject(ctx.params.id);
    if (!p) {
      ctx.el.appendChild(h('div', { class: 'stack' },
        UI.pageHead({ eyebrow: 'Projects', title: 'This project is not in this build', lede: 'There is no project "' + ctx.params.id + '" in the course content.' }),
        h('div', { class: 'row' }, UI.button('All projects', { href: '#/projects', kind: 'primary' }), UI.button('Learn', { href: '#/learn' }))));
      return null;
    }
    var pid = p.id;
    var title = p.title || String(pid).toUpperCase();
    var toc = [];
    var parts = [];
    function sec(id, name, kids, meta) {
      if (!kids) return;
      toc.push({ id: id, text: name, level: 2 });
      parts.push(UI.section({ title: name, id: id, meta: meta, className: 'pj-sec' }, kids));
    }

    var summary = h('div', { class: 'card pj-summary' });
    function drawSummary() {
      var pr = progress(p);
      var crit = criteria(p).length;
      summary.innerHTML = '';
      summary.appendChild(h('div', { class: 'pj-summary-grid' },
        pr.total ? UI.progressBar(pr.done / pr.total, { label: 'Milestone items ticked', text: pr.done + ' of ' + pr.total, ok: pr.done === pr.total }) : null,
        pr.accTotal ? UI.progressBar(pr.accDone / pr.accTotal, { label: 'Acceptance criteria met', text: pr.accDone + ' of ' + pr.accTotal, ok: pr.accDone === pr.accTotal }) : null,
        crit ? h('p', { class: 'pj-summary-score' }, h('span', { class: 'stat-label' }, 'Rubric self-score'),
          h('span', { class: 'pj-summary-value' }, pr.last && pr.last.max ? pr.last.total + ' of ' + pr.last.max : 'Not scored yet'),
          pr.last && pr.last.at ? h('span', { class: 'tiny muted' }, 'Saved ' + shortDate(pr.last.at)) : null) : null));
    }
    drawSummary();

    sec('pj-problem', 'The problem', p.problem ? h('div', { class: 'prose', html: App.md(txt(p.problem)) }) : null);
    var features = arr(p.features);
    sec('pj-features', 'Required features', features.length ? simpleList(features, 'pj-features') : null, features.length ? U.plural(features.length, 'feature') : null);
    var stack = arr(p.stack);
    sec('pj-stack', 'Stack', stack.length ? h('ul', { class: 'pj-stack', 'aria-label': 'Services in the stack' }, stack.map(function (s) { return h('li', { html: App.mdInline(txt(s)) }); })) : null);
    var ms = arr(p.milestones);
    sec('pj-milestones', 'Milestones', ms.length ? h('div', { class: 'pj-ms-list' },
      h('p', { class: 'small muted' }, 'Each milestone is the lab of one module. Tick an item when it works in your own account; your ticks are saved on this device.'),
      ms.map(function (m, i) { return milestoneCard(p, m, i, drawSummary); })) : null, ms.length ? U.plural(ms.length, 'milestone') : null);
    var acc = arr(p.acceptance);
    if (acc.length) {
      var accTally = h('p', { class: 'small muted pj-tally', 'aria-live': 'polite' });
      var drawAcc = function () { accTally.textContent = ticked(accKey(pid), acc.length) + ' of ' + U.plural(acc.length, 'criterion', 'criteria') + ' met'; };
      drawAcc();
      sec('pj-acceptance', 'Acceptance criteria', h('div', { class: 'card stack-sm stack pj-acc' },
        h('p', { class: 'small muted' }, 'Tick a criterion only when you have the evidence: a test report, a screenshot or a measured number.'),
        checklist(accKey(pid), acc, 'pj-' + U.slug(pid) + '-acc', function () { drawAcc(); drawSummary(); }), accTally), U.plural(acc.length, 'criterion', 'criteria'));
    }
    var stretch = arr(p.stretch);
    sec('pj-stretch', 'Stretch goals', stretch.length ? simpleList(stretch) : null);
    var publish = arr(p.publish);
    sec('pj-publish', 'What to publish', publish.length ? simpleList(publish) : null);
    sec('pj-readme', 'README template', readmeBlock(p));
    sec('pj-bullets', 'Resume bullets', bulletsBlock(p));
    sec('pj-rubric', 'Scoring rubric', rubricBlock(p, drawSummary), criteria(p).length ? U.plural(criteria(p).length, 'criterion', 'criteria') + ', four levels each' : null);

    ctx.el.appendChild(h('article', { class: 'pj-page stack-lg stack', 'data-project': pid },
      UI.pageHead({ eyebrow: ['Project ' + String(pid).toUpperCase(), modulesText(p)].filter(Boolean).join(' · '), title: title,
        actions: [UI.button('Print', { icon: 'print', onClick: function () { App.print('page'); } }), UI.button('All projects', { href: '#/projects', icon: 'chevLeft' })] }),
      summary, parts));
    App.onThisPage(toc);
    return null;
  }, { tab: 'more' });
})();
