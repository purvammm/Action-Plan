/* The app frame: settings on <html> (theme, text size, motion, revision mode), the top bar, the sidebar
   (main sections + course outline with progress), the bottom tab bar and its More sheet, the drawer,
   notice banners (storage problems, another tab, content errors), the celebration, printing and the
   progress export used by banners and Settings. Started by App.boot() through App.layout.init(). */
(function () {
  'use strict';
  var h = U.h;
  var mql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var expanded = {};
  var drawerOpen = false;
  var backdrop = null;
  var lastExport = null;
  var adopting = false;

  var SECTIONS = [
    { id: 'today', label: 'Today', href: '#/today', icon: 'today' },
    { id: 'plan', label: 'Plan', href: '#/plan', icon: 'plan' },
    { id: 'learn', label: 'Learn', href: '#/learn', icon: 'learn' },
    { id: 'practice', label: 'Practice', href: '#/practice', icon: 'practice' },
    { id: 'projects', label: 'Projects', href: '#/projects', icon: 'projects' },
    { id: 'interview', label: 'Interview', href: '#/interview', icon: 'interview' },
    { id: 'reference', label: 'Reference', href: '#/reference', icon: 'reference' },
    { id: 'progress', label: 'Progress', href: '#/progress', icon: 'progress' },
    { id: 'notes', label: 'Notes', href: '#/notes', icon: 'notes' },
    { id: 'settings', label: 'Settings', href: '#/settings', icon: 'settings' }
  ];
  App.SECTIONS = SECTIONS;

  // ---------------------------------------------------------------- settings on <html>
  App.applySettings = function () {
    var s = App.settings();
    var root = document.documentElement;
    var theme = s.theme === 'system' ? (mql && mql.matches ? 'dark' : 'light') : (s.theme === 'dark' ? 'dark' : 'light');
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-text', s.text || 'm');
    root.setAttribute('data-motion', s.motion || 'system');
    if (s.revision) root.setAttribute('data-revision', 'on'); else root.removeAttribute('data-revision');
    var rb = document.getElementById('revision-btn');
    if (rb) rb.setAttribute('aria-pressed', s.revision ? 'true' : 'false');
  };
  if (mql) {
    var onScheme = function () { if (App.state && App.settings().theme === 'system') App.applySettings(); };
    if (mql.addEventListener) mql.addEventListener('change', onScheme); else if (mql.addListener) mql.addListener(onScheme);
  }

  // ---------------------------------------------------------------- export (banners, Settings, reminders)
  App.exportProgress = function () {
    var st = App.store();
    if (!st) return false;
    var data = st.exportData();
    U.download('aws-cloud-course-progress-' + App.today() + '.json', JSON.stringify(data), 'application/json');
    lastExport = data.updated;
    UI.toast('Progress exported as a .json file. Keep it somewhere safe; Settings → Import restores it.', { kind: 'ok' });
    return true;
  };
  App.downloadUnreadable = function () {
    var st = App.store();
    var u = st && st.unreadable();
    var raw = (u && u.raw) || (App.state && App.state.recovered && App.state.recovered.raw);
    if (!raw) { UI.toast('There is no unreadable copy in this tab.'); return false; }
    U.download('aws-cloud-course-unreadable-' + App.today() + '.json', raw, 'application/json');
    return true;
  };

  // ---------------------------------------------------------------- banners
  // App.banner(id, { kind: 'warn'|'bad'|'info'|'dev', title, text, body: Node, actions: [{ label, onClick, primary }], dismissible })
  App.banner = function (id, o) {
    var root = document.getElementById('banners');
    if (!root) return null;
    App.removeBanner(id);
    var el = h('div', { class: 'banner banner-' + (o.kind || 'warn'), 'data-banner': id, role: o.kind === 'bad' ? 'alert' : null },
      UI.icon(o.kind === 'info' ? 'info' : 'warn'),
      h('div', { class: 'banner-text' }, o.title ? h('strong', null, o.title) : null, o.text ? h('span', null, o.text) : null, o.body || null),
      h('div', { class: 'banner-actions' },
        (o.actions || []).map(function (a) { return UI.button(a.label, { size: 'sm', kind: a.primary ? 'primary' : null, onClick: a.onClick }); }),
        o.dismissible ? UI.button('Dismiss', { size: 'sm', kind: 'ghost', onClick: function () { App.removeBanner(id); } }) : null));
    root.appendChild(el);
    return el;
  };
  App.removeBanner = function (id) {
    var root = document.getElementById('banners');
    var old = root && root.querySelector('[data-banner="' + id + '"]');
    if (old) old.remove();
  };

  function storageBanner(status) {
    if (status === 'blocked') {
      App.banner('storage', { kind: 'warn', title: 'Your progress is not being saved in this browser.',
        text: 'Storage is blocked for this file (for example in a private window or by a browser setting), so progress lives only in this tab. Export your progress before you close it, and import it next time.',
        actions: [{ label: 'Export progress', primary: true, onClick: App.exportProgress }, { label: 'Try saving again', onClick: retrySave }] });
    } else if (status === 'quota') {
      App.banner('storage', { kind: 'bad', title: 'Storage is full: your latest changes were not saved.',
        text: 'Export your progress now so nothing is lost. Other pages opened from files on this computer share the same storage area; clearing their data frees space.',
        actions: [{ label: 'Export progress', primary: true, onClick: App.exportProgress }, { label: 'Try saving again', onClick: retrySave }] });
    } else {
      App.removeBanner('storage');
    }
  }
  function retrySave() {
    var st = App.store();
    st.update(function () {});
    if (st.save()) UI.toast('Saved. Your progress is stored in this browser again.', { kind: 'ok' });
    else UI.toast('Saving still fails. Export your progress to keep it.', { kind: 'bad' });
  }
  function unreadableBanner(u) {
    App.banner('unreadable', { kind: 'bad', title: 'Your saved progress could not be read.',
      text: (u && u.reason ? u.reason + ' ' : '') + 'The course started fresh and the old data has not been overwritten yet. Download the unreadable copy to keep it.',
      actions: [{ label: 'Download the unreadable copy', primary: true, onClick: App.downloadUnreadable }], dismissible: true });
  }
  function conflictBanner() {
    App.banner('conflict', { kind: 'warn', title: 'This course is open in another tab, which saved different progress.',
      text: 'Saving is paused here so neither tab overwrites the other. Choose which progress to keep.',
      actions: [
        { label: 'Load the other tab’s progress', primary: true, onClick: function () { App.removeBanner('conflict'); App.store().resolveConflict('reload'); UI.toast('Loaded the progress saved by the other tab.', { kind: 'ok' }); } },
        { label: 'Keep this tab’s progress', onClick: function () { App.removeBanner('conflict'); App.store().resolveConflict('keep'); UI.toast('Kept this tab’s progress and saved it.', { kind: 'ok' }); } }] });
  }
  // Another tab saved. With no unsaved changes here nothing can be lost, so this tab quietly takes the
  // newer progress (keeping its own route and scroll); otherwise the learner chooses.
  function onConflict() {
    var st = App.store();
    if (App.hasUnsavedProgress()) { conflictBanner(); return; }
    var myUi = JSON.parse(JSON.stringify(App.state.ui));
    adopting = true;
    var ok = st.resolveConflict('reload');
    adopting = false;
    if (ok && App.state) App.state.ui = myUi;
    afterReplace();
  }
  function contentBanner() {
    var errs = window.__contentErrors || [];
    if (!errs.length) return;
    App.banner('content', { kind: 'dev', title: 'Developer notice: ' + U.plural(errs.length, 'content file') + ' failed to load, so parts of the course are missing.',
      body: h('ul', null, errs.slice(0, 8).map(function (e) { return h('li', null, e.file + ': ' + String(e.message).slice(0, 240)); })), dismissible: true });
  }

  function afterReplace() {
    App.applySettings();
    renderSidebar();
    if (App.refresh) App.refresh();
  }

  // ---------------------------------------------------------------- celebration
  var lastCelebration = { key: '', at: 0 };
  var TITLES = { module: 'Module complete', phase: 'Phase complete', course: 'Course plan complete', lesson: 'Lesson complete', session: 'Session finished' };
  App.celebrate = function (kind, message) {
    var key = kind + '|' + message;
    var now = Date.now();
    if (lastCelebration.key === key && now - lastCelebration.at < 6000) return;
    lastCelebration = { key: key, at: now };
    var old = document.querySelector('.celebrate');
    if (old) old.remove();
    var art = UI.svgFrom('<svg viewBox="0 0 64 52" aria-hidden="true" focusable="false"><path class="cel-route" d="M6 46 C 20 46, 22 30, 34 30 S 52 18, 58 8"/>' +
      '<g><rect class="cb" x="8" y="30" width="16" height="16" rx="3.5"/><rect class="cb is-solid" x="26" y="30" width="16" height="16" rx="3.5"/><rect class="cb" x="17" y="12" width="16" height="16" rx="3.5"/></g></svg>');
    var el = h('div', { class: 'celebrate', role: 'status' }, art,
      h('div', { class: 'cel-text' }, h('strong', { class: 'cel-title' }, TITLES[kind] || 'Well done'), h('span', { class: 'cel-msg' }, message || '')),
      UI.button('Dismiss', { iconOnly: true, icon: 'close', kind: 'ghost', size: 'sm', onClick: function () { el.remove(); } }));
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 6500);
  };

  // ---------------------------------------------------------------- printing
  // App.print('plan' | 'lesson' | 'cheatsheet' | 'page'): sets html[data-print] for the print stylesheet.
  App.print = function (kind) {
    var root = document.documentElement;
    root.setAttribute('data-print', kind || 'page');
    var cleaned = false;
    function done() { if (cleaned) return; cleaned = true; root.removeAttribute('data-print'); window.removeEventListener('afterprint', done); }
    window.addEventListener('afterprint', done);
    try { window.print(); } catch (e) { /* printing unavailable */ }
    setTimeout(done, 1500);
  };

  // ---------------------------------------------------------------- top bar
  function renderTopbar() {
    var menu = document.getElementById('menu-btn');
    if (menu && !menu.firstChild) {
      menu.appendChild(UI.icon('menu'));
      menu.addEventListener('click', function () { if (drawerOpen) closeDrawer(); else openDrawer(); });
    }
    var acts = document.getElementById('topbar-actions');
    if (!acts || acts.childNodes.length) return;
    acts.appendChild(h('span', { id: 'timer-slot' }));
    var search = h('button', { type: 'button', class: 'btn btn-ghost search-btn', id: 'search-btn', 'aria-label': 'Search the course', 'aria-keyshortcuts': '/ Control+K Meta+K', title: 'Search (/ or Ctrl+K)' },
      UI.icon('search'), h('span', { class: 'search-label' }, 'Search'), h('kbd', { class: 'kbd', 'aria-hidden': 'true' }, '/'));
    search.addEventListener('click', function () { if (App.search) App.search.open(); });
    var rev = h('button', { type: 'button', class: 'btn btn-ghost revision-btn', id: 'revision-btn', 'aria-pressed': App.revisionMode() ? 'true' : 'false',
      title: 'Revision mode: show only interview answers, traps, key tables, quick recalls and cheat sheets' },
      UI.icon('bolt'), h('span', { class: 'btn-label' }, 'Revision'), h('span', { class: 'visually-hidden' }, ' mode'));
    rev.addEventListener('click', function () {
      var on = !App.revisionMode();
      App.setRevisionMode(on);
      UI.toast(on ? 'Revision mode on: long explanations are hidden.' : 'Revision mode off: full lessons are shown.');
    });
    acts.appendChild(search);
    acts.appendChild(rev);
  }

  // ---------------------------------------------------------------- sidebar
  function currentModule() {
    var c = App.current();
    if (!c) return null;
    var m = /^\/learn\/(m\d+)/.exec(c.path);
    if (m) return m[1];
    var s = /^\/session\/(s\d+)/.exec(c.path);
    if (s && App.sessions) { var x = App.sessions.get(s[1]); return x ? x.module : null; }
    return null;
  }
  function navLink(sec, cur) {
    var count = null;
    if (sec.id === 'practice' && App.state) {
      var due = App.cards.due().length;
      if (due) count = h('span', { class: 'badge badge-accent nav-count' }, String(due), h('span', { class: 'visually-hidden' }, ' flashcards due'));
    }
    return h('li', null, h('a', { class: 'nav-link', href: sec.href, 'data-nav': sec.id, 'aria-current': cur === sec.id ? 'page' : null }, UI.icon(sec.icon), sec.label, count));
  }
  function lessonLink(label, num, href, done, isCur) {
    return h('li', null, h('a', { class: 'side-lesson' + (done ? ' is-done' : ''), href: href, 'aria-current': isCur ? 'page' : null },
      num ? h('span', { class: 'lnum' }, num) : null, h('span', { class: 'ltitle' }, label),
      done ? UI.icon('check', 'done-mark') : null, done ? h('span', { class: 'visually-hidden' }, ' (completed)') : null));
  }
  function moduleItem(m, curHash, curMod) {
    var lc = App.lessons.count(m.id);
    var plan = App.plan();
    var mp = plan.modules[m.id] || {};
    var open = expanded[m.id] !== undefined ? expanded[m.id] : m.id === curMod;
    var listId = 'side-' + m.id;
    var num = App.course.moduleNum(m);
    var pct = lc.total ? lc.done / lc.total : 0;
    var meter = h('span', { class: 'side-meter', 'aria-hidden': 'true' }, h('span'));
    meter.firstChild.style.width = Math.round(pct * 100) + '%';
    var btn = h('button', { type: 'button', class: 'side-module-btn', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': listId },
      UI.moduleIcon(num, { done: mp.complete }),
      h('span', { class: 'side-module-title' }, h('span', null, num + ' · ' + App.course.moduleTitle(m)), meter,
        h('span', { class: 'visually-hidden' }, ', ' + lc.done + ' of ' + lc.total + ' lessons done')),
      UI.icon('chev', 'chev'));
    var items = [lessonLink('Module overview', null, App.href.module(m.id), false, curHash === App.href.module(m.id))];
    (m.lessons || []).forEach(function (l) {
      if (!l || !l.id) return;
      var href = App.href.lesson(l.id);
      items.push(lessonLink(l.title || l.id, l.num, href, App.lessons.isDone(l.id), curHash.split('?')[0] === href));
    });
    if (m.lab) items.push(lessonLink('Lab: ' + (m.lab.title || 'hands-on lab'), null, App.href.lab(m.id), App.sessions.isFinished((App.sessions.byItem(m.lab.id) || {}).id), curHash.indexOf(App.href.lab(m.id)) === 0));
    if (m.quiz && m.quiz.length) items.push(lessonLink('Module quiz', null, App.href.quiz(m.id), !!App.quiz.last(m.id + '-quiz'), curHash.indexOf(App.href.quiz(m.id)) === 0));
    if (m.review) items.push(lessonLink(m.review.title || 'Weekly review', null, App.href.review(m.id), App.sessions.isFinished((App.sessions.byItem(m.review.id) || {}).id), curHash.indexOf(App.href.review(m.id)) === 0));
    if (m.checkpoint) items.push(lessonLink(m.checkpoint.title || 'Checkpoint', null, App.href.checkpoint(m.id), App.sessions.isFinished((App.sessions.byItem(m.checkpoint.id) || {}).id), curHash.indexOf(App.href.checkpoint(m.id)) === 0));
    var ul = h('ul', { class: 'side-lessons', id: listId, hidden: !open }, items);
    btn.addEventListener('click', function () {
      var now = btn.getAttribute('aria-expanded') !== 'true';
      expanded[m.id] = now;
      btn.setAttribute('aria-expanded', now ? 'true' : 'false');
      ul.hidden = !now;
    });
    return h('li', { class: 'side-module' + (m.id === curMod ? ' is-current' : '') }, btn, ul);
  }
  function renderSidebar() {
    var side = document.getElementById('sidebar');
    if (!side || !App.state) return;
    var keep = side.scrollTop;
    var c = App.current();
    var cur = c ? (c.path.split('/')[1] || 'today') : 'today';
    if (cur === 'session' || cur === 'welcome') cur = 'today';
    var curHash = c ? c.hash : '';
    var curMod = currentModule();
    side.innerHTML = '';
    side.appendChild(h('div', { class: 'side-section' }, h('ul', { class: 'nav-list' }, SECTIONS.map(function (s) { return navLink(s, cur); }))));
    var outline = h('div', { class: 'side-section' }, h('h2', { class: 'side-heading', id: 'side-outline' }, 'Course outline'));
    var mods = App.course.modules();
    var phases = App.course.phases();
    if (!mods.length) outline.appendChild(h('p', { class: 'side-empty' }, 'The modules appear here as they are added to the course.'));
    phases.forEach(function (p) {
      var pm = mods.filter(function (m) { return m.phase === p.num; });
      outline.appendChild(h('h3', { class: 'side-phase' }, h('span', { class: 'tnum' }, 'Phase ' + p.num), ' · ' + p.title));
      if (!pm.length) { outline.appendChild(h('p', { class: 'side-empty' }, 'Not in this build yet.')); return; }
      outline.appendChild(h('ul', { class: 'nav-list' }, pm.map(function (m) { return moduleItem(m, curHash, curMod); })));
    });
    var loose = mods.filter(function (m) { return !phases.some(function (p) { return p.num === m.phase; }); });
    if (loose.length) outline.appendChild(h('ul', { class: 'nav-list' }, loose.map(function (m) { return moduleItem(m, curHash, curMod); })));
    side.appendChild(outline);
    side.scrollTop = keep;
  }
  var sidebarQueued = false;
  function queueSidebar() {
    if (sidebarQueued) return;
    sidebarQueued = true;
    requestAnimationFrame(function () { sidebarQueued = false; renderSidebar(); renderTabbar(); });
  }

  // ---------------------------------------------------------------- drawer (< 1024 px)
  function isDrawer() { return window.matchMedia ? window.matchMedia('(max-width: 1023px)').matches : window.innerWidth < 1024; }
  function openDrawer() {
    var side = document.getElementById('sidebar');
    if (!side || !isDrawer()) return;
    drawerOpen = true;
    side.classList.add('is-open');
    document.getElementById('menu-btn').setAttribute('aria-expanded', 'true');
    backdrop = h('div', { class: 'backdrop', 'aria-hidden': 'true' });
    backdrop.addEventListener('click', closeDrawer);
    document.body.appendChild(backdrop);
    ['main', 'tabbar'].forEach(function (id) { var el = document.getElementById(id); if (el) el.setAttribute('inert', ''); });
    var first = side.querySelector('[aria-current="page"]') || side.querySelector('a, button');
    if (first) setTimeout(function () { first.focus(); }, 30);
  }
  function closeDrawer(noFocus) {
    if (!drawerOpen) return;
    drawerOpen = false;
    var side = document.getElementById('sidebar');
    side.classList.remove('is-open');
    var menu = document.getElementById('menu-btn');
    menu.setAttribute('aria-expanded', 'false');
    if (backdrop) { backdrop.remove(); backdrop = null; }
    ['main', 'tabbar'].forEach(function (id) { var el = document.getElementById(id); if (el) el.removeAttribute('inert'); });
    if (noFocus !== true && side.contains(document.activeElement)) menu.focus();
  }

  // ---------------------------------------------------------------- bottom tab bar and More sheet (<= 640 px)
  var TABS = [
    { id: 'today', label: 'Today', href: '#/today', icon: 'today' },
    { id: 'learn', label: 'Learn', href: '#/learn', icon: 'learn' },
    { id: 'practice', label: 'Practice', href: '#/practice', icon: 'practice' },
    { id: 'progress', label: 'Progress', href: '#/progress', icon: 'progress' }
  ];
  function renderTabbar() {
    var bar = document.getElementById('tabbar');
    if (!bar) return;
    var c = App.current();
    var tab = c ? c.tab : 'today';
    bar.innerHTML = '';
    TABS.forEach(function (t) {
      bar.appendChild(h('a', { class: 'tab-item', href: t.href, 'aria-current': tab === t.id ? 'page' : null }, UI.icon(t.icon), h('span', null, t.label)));
    });
    var more = h('button', { type: 'button', class: 'tab-item' + (tab === 'more' ? ' is-current' : ''), 'aria-haspopup': 'dialog', id: 'more-btn' }, UI.icon('more'), h('span', null, 'More'),
      tab === 'more' ? h('span', { class: 'visually-hidden' }, ' (current section)') : null);
    more.addEventListener('click', openMore);
    bar.appendChild(more);
  }
  function openMore() {
    var c = App.current();
    var cur = c ? (c.path.split('/')[1] || '') : '';
    var items = ['plan', 'projects', 'interview', 'reference', 'notes', 'settings'].map(function (id) {
      var s = SECTIONS.filter(function (x) { return x.id === id; })[0];
      return h('li', null, h('a', { class: 'sheet-link', href: s.href, 'aria-current': cur === id ? 'page' : null }, UI.icon(s.icon), s.label));
    });
    var d;
    var searchBtn = h('button', { type: 'button', class: 'sheet-link' }, UI.icon('search'), 'Search');
    searchBtn.addEventListener('click', function () { d.close(); if (App.search) App.search.open(); });
    var outlineBtn = h('button', { type: 'button', class: 'sheet-link' }, UI.icon('list'), 'Course outline');
    outlineBtn.addEventListener('click', function () { d.close(); setTimeout(openDrawer, 20); });
    items.push(h('li', null, searchBtn), h('li', null, outlineBtn));
    var rev = UI.switch({ label: 'Revision mode', checked: App.revisionMode(), onChange: function (on) { App.setRevisionMode(on); } });
    d = UI.dialog({ title: 'More', className: 'sheet', body: h('div', { class: 'stack' }, h('ul', { class: 'sheet-grid' }, items), rev) });
    d.el.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a.sheet-link')) d.close(); });
  }

  // ---------------------------------------------------------------- init
  function init() {
    renderTopbar();
    App.applySettings();
    renderSidebar();
    renderTabbar();
    contentBanner();
    var st = App.store();
    storageBanner(st.status());
    if (st.unreadable()) unreadableBanner(st.unreadable());

    var skip = document.getElementById('skip-link');
    if (skip) skip.addEventListener('click', function (e) {
      e.preventDefault();
      var main = document.getElementById('main');
      var target = main.querySelector('h1') || main;
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus();
    });
    document.getElementById('sidebar').addEventListener('click', function (e) {
      if (drawerOpen && e.target.closest && e.target.closest('a[href]')) closeDrawer(true);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawerOpen) { e.preventDefault(); closeDrawer(); } });
    window.addEventListener('resize', U.debounce(function () { if (drawerOpen && !isDrawer()) closeDrawer(true); }, 150));

    App.on('route', function () { queueSidebar(); if (drawerOpen) closeDrawer(true); });
    ['lesson', 'session', 'placement', 'cards', 'quiz', 'checks'].forEach(function (ev) { App.on(ev, queueSidebar); });
    App.on('settings', App.applySettings);
    App.on('store:status', function (d) { storageBanner(d.status); });
    App.on('store:unreadable', unreadableBanner);
    App.on('store:conflict', onConflict);
    App.on('store:replaced', function (d) {
      if (adopting) return;
      afterReplace();
      if (d && d.reason === 'reload') App.removeBanner('conflict');
    });
    window.addEventListener('beforeunload', function (e) {
      var s = App.store();
      if (!s || s.status() === 'ok' || !App.state) return;
      if (lastExport && lastExport === App.state.updated) return;
      e.preventDefault();
      e.returnValue = '';
    });
  }

  App.layout = { init: init, renderSidebar: renderSidebar, renderTabbar: renderTabbar, openDrawer: openDrawer, closeDrawer: closeDrawer, openMore: openMore, refresh: queueSidebar };
})();
