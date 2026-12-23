/* Settings (#/settings): profile, pace (applied at once, with the projected finish), theme, text size,
   motion, revision mode, timer length, backup and restore (export .json; import with validation, a
   summary of the changes, Replace or Merge and one Undo), notes export, .ics export, print, reset (type
   RESET, backup offered first, undoable once) and the storage status. #/settings/sources lists the
   versions, prices, values and sources from COURSE.facts with their checked dates. */
(function () {
  'use strict';
  var h = U.h;
  var MAX_IMPORT = 5 * 1024 * 1024;

  function ext(url, text) {
    if (!/^https?:\/\//i.test(String(url || ''))) return h('span', null, text || url || '');
    return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text || url, h('span', { class: 'visually-hidden' }, ' (opens in a new tab)'));
  }
  function kb(n) { return n < 1024 ? n + ' bytes' : (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB'; }

  // ---------------------------------------------------------------- import
  function readFile(file) {
    if (file.text) return file.text();
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = function () { rej(r.error); }; r.readAsText(file); });
  }
  function errorDialog(title, lines) {
    UI.dialog({ title: title, body: h('div', { class: 'stack-sm stack' }, lines.map(function (l) { return h('p', null, l); })), actions: [{ label: 'Close', primary: true }] });
  }
  function changeTable(rows) {
    if (!rows.length) return h('p', { class: 'muted' }, 'Nothing would change: the file holds the same progress as this browser.');
    return UI.table({ caption: 'What changes', head: ['Item', 'Now', 'After the import'], rows: rows.map(function (r) { return [r.label, String(r.from), String(r.to)]; }), numeric: [1, 2] });
  }
  App.importProgress = function (file) {
    if (!file) return;
    if (file.size > MAX_IMPORT) { errorDialog('This file is too large', ['Progress exports are small (usually well under 1 MB). This file is ' + kb(file.size) + ', so it is probably not a progress export.']); return; }
    readFile(file).then(function (text) {
      var obj;
      try { obj = JSON.parse(text); } catch (e) { errorDialog('This file cannot be imported', ['It is not valid JSON (' + String(e.message).slice(0, 120) + '). Choose a file exported from Settings → Export progress.']); return; }
      var st = App.store();
      var rep = st.preview(obj, 'replace');
      if (!rep.ok) { errorDialog('This file cannot be imported', rep.errors); return; }
      var mer = st.preview(obj, 'merge');
      var mode = 'merge';
      var summaryBox = h('div');
      function drawSummary() { summaryBox.innerHTML = ''; summaryBox.appendChild(changeTable((mode === 'merge' ? mer : rep).rows)); }
      var inc = rep.incoming;
      var modes = h('div', { class: 'choice-list' }, [
        ['merge', 'Merge (recommended)', 'Keep the progress from both: the further status, the later review and every note win.'],
        ['replace', 'Replace', 'Use only the file. Progress made in this browser since that export is replaced.']
      ].map(function (m) {
        var inp = h('input', { type: 'radio', name: 'import-mode', value: m[0], checked: m[0] === mode });
        inp.addEventListener('change', function () { if (inp.checked) { mode = m[0]; drawSummary(); } });
        return h('label', { class: 'choice' }, inp, h('span', null, h('span', { class: 'choice-title' }, m[1]), h('span', { class: 'choice-sub' }, m[2])));
      }));
      drawSummary();
      UI.dialog({ title: 'Import progress', wide: true,
        body: h('div', { class: 'stack' },
          h('p', null, h('strong', null, file.name), ': ' + U.plural(inc.lessons, 'lesson') + ' completed, ' + U.plural(inc.sessions, 'session') + ' finished, ' + U.plural(inc.cards, 'flashcard') + ', ' + U.plural(inc.notes, 'note') + ', ' + U.fmtMinutes(inc.minutes) + ' logged.'),
          h('fieldset', { class: 'field' }, h('legend', null, 'How to import'), modes), summaryBox,
          h('p', { class: 'small muted' }, 'A safety copy of your current progress is kept, so you can undo this import once.')),
        actions: [{ label: 'Cancel', value: false }, { label: 'Import', primary: true, onClick: function () {
          var r = st.importData(obj, mode);
          if (!r.ok) { errorDialog('The import failed', r.errors); return; }
          UI.toast('Progress imported (' + (mode === 'merge' ? 'merged' : 'replaced') + ').', { kind: 'ok', action: { label: 'Undo', onClick: App.undoLast } });
        } }] });
    }, function (e) { errorDialog('The file could not be read', [String(e && e.message || e)]); });
  };

  App.undoLast = function () {
    var c = App.store().undo();
    if (c) { UI.toast('Restored your progress from before the ' + (c.kind === 'reset' ? 'reset' : 'import') + '.', { kind: 'ok' }); if (c.kind === 'reset') App.navigate('#/today'); }
    else UI.toast('There is nothing to undo in this tab.');
  };

  // ---------------------------------------------------------------- reset
  App.resetProgress = function () {
    var input = h('input', { class: 'input', type: 'text', autocomplete: 'off', spellcheck: 'false', id: 'reset-confirm', 'aria-describedby': 'reset-help' });
    var keep = h('input', { type: 'checkbox', checked: true, id: 'reset-keep' });
    var d = UI.dialog({ title: 'Reset all progress', initialFocus: input,
      body: h('div', { class: 'stack' },
        h('p', null, 'This removes your progress from this browser: completed lessons, sessions, quiz attempts, flashcards, notes and the study log. Your plan starts again from the welcome screen.'),
        h('div', { class: 'row' }, UI.button('Download a backup first', { icon: 'download', onClick: App.exportProgress })),
        h('label', { class: 'check' }, keep, 'Keep my appearance settings (theme, text size, motion)'),
        UI.field('Type RESET to confirm', input), h('p', { class: 'hint', id: 'reset-help' }, 'You can undo a reset once, in this tab, until you close it.')),
      actions: [{ label: 'Cancel', value: false }, { label: 'Reset progress', danger: true, id: 'reset-go', disabled: true, onClick: function () {
        if (input.value.trim() !== 'RESET') { input.focus(); return false; }
        if (App.timer.state().active) App.timer.stop(true);
        App.store().reset({ keepSettings: keep.checked });
        App.navigate('#/welcome');
        UI.toast('Progress reset.', { action: { label: 'Undo', onClick: App.undoLast } });
      } }] });
    var go = d.el.querySelector('#reset-go');
    input.addEventListener('input', function () { go.disabled = input.value.trim() !== 'RESET'; });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !go.disabled) { e.preventDefault(); go.click(); } });
  };

  // ---------------------------------------------------------------- the settings page
  function profileCard() {
    var p = App.state.profile;
    var name = h('input', { class: 'input', type: 'text', value: p.name, maxlength: '60', autocomplete: 'given-name' });
    var start = h('input', { class: 'input', type: 'date', value: p.startDate });
    var target = h('input', { class: 'input', type: 'date', value: p.targetDate || '' });
    var msg = h('p', { class: 'small muted', 'aria-live': 'polite' });
    function save() {
      var t = /^\d{4}-\d{2}-\d{2}$/.test(target.value) ? target.value : null;
      var s0 = /^\d{4}-\d{2}-\d{2}$/.test(start.value) ? start.value : p.startDate;
      if (t && t <= s0) { msg.textContent = 'The target date must be after the start date.'; return; }
      App.update(function (s) { s.profile.name = name.value.trim().slice(0, 60) || 'Purvam'; s.profile.startDate = s0; s.profile.targetDate = t; }, 'profile');
      App.emit('profile', {});
      var pl = App.plan();
      msg.textContent = 'Saved. ' + (App.v.onTrackText(pl.onTrack) || (pl.finish ? 'Projected finish: ' + U.fmtDate(pl.finish, { weekday: true }) + '.' : ''));
    }
    [name, start, target].forEach(function (i) { i.addEventListener('change', save); });
    return UI.section({ title: 'Profile', id: 'set-profile' }, h('div', { class: 'card stack' },
      h('div', { class: 'grid-3' }, UI.field('Name', name), UI.field('Start date', start), UI.field('Target date (optional)', target, 'Clear it to remove the target.')), msg,
      h('p', { class: 'small' }, h('a', { href: '#/welcome' }, 'Open the welcome screen'), ' to see the placement checks again.')));
  }

  function paceCard() {
    var p = App.state.profile;
    var draft = { pace: p.pace, custom: Object.assign({}, p.custom), restDays: p.restDays.slice() };
    var out = h('p', { class: 'projection', 'aria-live': 'polite' });
    function apply() {
      var week = Schedule.weekPlan(Object.assign({}, App.state.profile, draft), (App.course.data().meta || {}).paces);
      if (!Schedule.perWeek(week)) { out.textContent = 'Plan at least one session a week: this change was not saved.'; return; }
      App.update(function (s) { s.profile.pace = draft.pace; s.profile.custom = Object.assign({}, draft.custom); s.profile.restDays = draft.restDays.slice(); }, 'profile');
      App.emit('profile', {});
      show();
    }
    function show() { var pr = App.v.projectFor(App.state.profile); out.textContent = App.v.projectionText(pr, App.state.profile) + ' ' + App.v.onTrackText(pr.onTrack); }
    var ed = App.v.paceEditor(draft, apply);
    show();
    return UI.section({ title: 'Pace', id: 'set-pace' }, h('div', { class: 'card stack' }, ed, h('div', { class: 'projection-box' }, out)));
  }

  function appearanceCard() {
    var s = App.settings();
    return UI.section({ title: 'Appearance', id: 'set-look' }, h('div', { class: 'card stack' },
      UI.segmented({ legend: 'Theme', name: 'set-theme', value: s.theme, options: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'System' }], onChange: function (v) { App.setSetting('theme', v); } }),
      UI.segmented({ legend: 'Text size', name: 'set-text', value: s.text, options: [{ value: 's', label: 'Small' }, { value: 'm', label: 'Medium' }, { value: 'l', label: 'Large' }], onChange: function (v) { App.setSetting('text', v); } }),
      UI.segmented({ legend: 'Motion', name: 'set-motion', value: s.motion, options: [{ value: 'system', label: 'Follow the system' }, { value: 'reduce', label: 'Reduce' }, { value: 'full', label: 'Full' }], onChange: function (v) { App.setSetting('motion', v); } })));
  }

  function studyCard() {
    var s = App.settings();
    var off = App.on('revision', function (d) { var b = document.getElementById('set-revision'); if (b) b.setAttribute('aria-checked', d.on ? 'true' : 'false'); });
    var card = UI.section({ title: 'Study', id: 'set-study' }, h('div', { class: 'card stack' },
      h('div', { class: 'stack-sm stack' }, UI.switch({ label: 'Revision mode', checked: s.revision, id: 'set-revision', describedBy: 'rev-help', onChange: function (on) { App.setRevisionMode(on); } }),
        h('p', { class: 'hint small muted', id: 'rev-help' }, 'Hides long explanations and shows only interview answers, traps, key tables, quick recalls and cheat sheets: for the last days before an interview. The lightning button in the top bar switches it too.')),
      UI.segmented({ legend: 'Focus timer length', name: 'set-timer', value: String(s.timer), options: [{ value: '25', label: '25 minutes' }, { value: '50', label: '50 minutes' }], onChange: function (v) { App.setSetting('timer', +v); } })));
    card.destroy = off;
    return card;
  }

  function backupCard() {
    var st = App.store();
    var status = st.status();
    var size = st.size();
    var file = h('input', { type: 'file', accept: '.json,application/json', class: 'visually-hidden', id: 'import-file', tabindex: '-1', 'aria-label': 'Progress file to import' });
    file.addEventListener('change', function () { var f = file.files && file.files[0]; file.value = ''; if (f) App.importProgress(f); });
    var importBtn = UI.button('Import progress', { icon: 'upload', id: 'import-btn', onClick: function () { file.click(); } });
    var safety = st.safety();
    var statusText = status === 'ok' ? 'Saved in this browser under its own key (' + st.key + '), using ' + kb(size) + '. Nothing leaves this device.'
      : status === 'blocked' ? 'Not saved: this browser blocks storage for this file, so progress lives only in this tab. Export before you close it.'
        : 'Not saved: browser storage is full. Export your progress now.';
    var unread = st.unreadable() || App.state.recovered;
    return UI.section({ title: 'Backup and restore', id: 'set-backup' }, h('div', { class: 'card stack' },
      h('p', { class: 'row' }, UI.icon(status === 'ok' ? 'shield' : 'warn'), h('span', { class: 'grow' }, statusText)),
      h('div', { class: 'row' }, UI.button('Export progress (.json)', { kind: 'primary', icon: 'download', id: 'export-btn', onClick: App.exportProgress }), importBtn, file,
        safety ? UI.button('Undo the last ' + (safety.kind === 'reset' ? 'reset' : 'import'), { icon: 'undo', id: 'undo-btn', onClick: App.undoLast }) : null),
      h('p', { class: 'small muted' }, 'Export regularly, and before clearing browser data or moving to another computer. Import checks the file first and shows what will change.'),
      unread ? h('div', { class: 'row' }, h('span', { class: 'small' }, 'An earlier save could not be read; a copy is kept.'), UI.button('Download the unreadable copy', { size: 'sm', onClick: App.downloadUnreadable })) : null));
  }

  function exportsCard() {
    return UI.section({ title: 'Notes, calendar and printing', id: 'set-exports' }, h('div', { class: 'card stack' },
      h('div', { class: 'row' },
        UI.button('Export notes (Markdown)', { icon: 'notes', onClick: App.exportNotes }),
        UI.button('Export plan to calendar (.ics)', { icon: 'calendar', onClick: App.exportIcs }),
        UI.button('Print the plan', { icon: 'print', onClick: function () { App.navigate('#/plan'); setTimeout(function () { App.print('plan'); }, 150); } })),
      h('p', { class: 'small muted' }, 'The calendar file holds your projected sessions as all-day events; export it again after you change the pace. Lessons and cheat sheets have their own print buttons.')));
  }

  function dangerCard() {
    return UI.section({ title: 'Reset', id: 'set-reset' }, h('div', { class: 'card stack' },
      h('p', null, 'Start the course again on this device. You are offered a backup first, and you can undo the reset once.'),
      h('div', { class: 'row' }, UI.button('Reset progress…', { kind: 'danger', icon: 'trash', id: 'reset-btn', onClick: App.resetProgress }))));
  }

  App.route('/settings', function (ctx) {
    var study = studyCard();
    var meta = App.course.data().meta || {};
    ctx.el.appendChild(h('div', { class: 'settings stack-lg stack' },
      UI.pageHead({ eyebrow: 'Settings', title: 'Settings', lede: 'Everything is stored in this browser only. No account, no tracking.' }),
      profileCard(), paceCard(), appearanceCard(), study, backupCard(), exportsCard(),
      UI.section({ title: 'Versions & sources', id: 'set-sources' }, h('div', { class: 'card row row-between' },
        h('p', { class: 'grow' }, 'Every version, price and limit in the course, with the date it was checked against an official page' + (meta.factsDated ? ' (facts dated ' + U.fmtDate(meta.factsDated, { long: true }) + ')' : '') + '.'),
        UI.button('Open Versions & sources', { href: '#/settings/sources', icon: 'reference' }))),
      dangerCard(),
      meta.build ? h('p', { class: 'tiny muted' }, 'Build ' + String(meta.build.at || '').slice(0, 16).replace('T', ' ') + ' UTC · ' + U.plural(meta.build.files || 0, 'source file') + ' · app ' + App.version) : null));
    var offs = [App.on('store:status', App.refresh)];
    return function () { if (study.destroy) study.destroy(); offs.forEach(function (f) { f(); }); };
  }, { tab: 'more', title: 'Settings' });

  // ---------------------------------------------------------------- Versions & sources
  function flattenValues(obj, prefix, out) {
    Object.keys(obj || {}).forEach(function (k) {
      var v = obj[k];
      var key = prefix ? prefix + '.' + k : k;
      if (v && typeof v === 'object' && !Array.isArray(v) && Object.prototype.hasOwnProperty.call(v, 'value')) out.push({ key: key, v: v });
      else if (v && typeof v === 'object' && !Array.isArray(v)) flattenValues(v, key, out);
    });
    return out;
  }
  function checked(d) { return d ? U.fmtDate(String(d).slice(0, 10)) : '–'; }

  App.route('/settings/sources', function (ctx) {
    var F = App.course.data().facts || {};
    var prices = F.prices || {};
    var ids = Object.keys(prices).sort();
    var versions = Object.keys(F.versions || {}).sort();
    var values = flattenValues(F.values, '', []);
    var sources = (F.sources || []).slice();
    var filter = h('input', { class: 'input', type: 'search', id: 'price-filter', placeholder: 'Filter prices, for example nat or s3', autocomplete: 'off' });
    var priceBox = h('div');
    function drawPrices() {
      var q = filter.value.trim().toLowerCase();
      var rows = ids.filter(function (id) { var p = prices[id]; return !q || (id + ' ' + (p.label || '')).toLowerCase().indexOf(q) >= 0; }).map(function (id) {
        var p = prices[id];
        return [h('code', null, id), p.label || '', (typeof Tokens !== 'undefined' ? Tokens.formatUsd(p.usd) : 'USD ' + p.usd) + ' ' + (p.unit || ''), p.region || F.region || '', checked(p.checked), p.url ? ext(p.url, 'Pricing page') : '–'];
      });
      priceBox.innerHTML = '';
      priceBox.appendChild(rows.length ? UI.table({ caption: U.plural(rows.length, 'price') + (q ? ' matching “' + q + '”' : ''), head: ['Id', 'What', 'Price', 'Region', 'Checked', 'Source'], rows: rows, label: 'Prices' })
        : h('p', { class: 'muted' }, ids.length ? 'No prices match “' + q + '”.' : 'No prices are in this build.'));
    }
    filter.addEventListener('input', U.debounce(drawPrices, 120));
    drawPrices();
    var has = ids.length || versions.length || values.length || sources.length;
    ctx.el.appendChild(h('div', { class: 'sources stack-lg stack' },
      UI.pageHead({ eyebrow: 'Settings', title: 'Versions & sources', lede: 'What the course relies on, and when each item was last checked against an official page' + (F.checkedOn ? ' (checked on ' + U.fmtDate(F.checkedOn, { long: true }) + ', Region ' + (F.region || 'ap-south-1') + ', prices in ' + (F.currency || 'USD') + ')' : '') + '. Prices change: confirm on the linked page before you rely on one.',
        actions: [UI.button('Back to Settings', { href: '#/settings', icon: 'chevLeft' })] }),
      !has ? UI.emptyState({ title: 'No facts in this build', body: 'The verified versions, prices and sources appear here when the facts file is part of the build.' }) : null,
      versions.length ? UI.section({ title: 'Versions' }, UI.table({ caption: 'Tool and runtime versions used in the course', head: ['Item', 'Version', 'Checked', 'Source'], label: 'Versions',
        rows: versions.map(function (k) { var v = F.versions[k] || {}; return [k, String(v.value != null ? v.value : ''), checked(v.checked), v.src ? ext(v.src, 'Source') : '–']; }) })) : null,
      ids.length ? UI.section({ title: 'Prices', meta: (F.region || 'ap-south-1') + ' unless the label says otherwise' }, h('div', { class: 'stack-sm stack' }, UI.field('Filter prices', filter), priceBox)) : null,
      values.length ? UI.section({ title: 'Values and limits' }, UI.table({ caption: 'Verified values used in the course', head: ['Item', 'Value', 'Checked', 'Source'], label: 'Values',
        rows: values.map(function (x) { return [h('code', null, x.key), String(x.v.value), checked(x.v.checked), x.v.src ? ext(x.v.src, 'Source') : '–']; }) })) : null,
      sources.length ? UI.section({ title: 'Sources', meta: U.plural(sources.length, 'source') }, h('ol', { class: 'list card source-list' }, sources.map(function (s) {
        return h('li', { class: 'stack-sm stack' }, h('span', { class: 'item-title' }, ext(s.url, s.title || s.url)),
          h('span', { class: 'item-meta' }, 'Page date: ' + (s.date || 'n.d.') + ' · checked ' + checked(s.checked)), s.used ? h('span', { class: 'small' }, s.used) : null);
      }))) : null));
  }, { tab: 'more', nav: 'settings', title: 'Versions & sources' });
})();
