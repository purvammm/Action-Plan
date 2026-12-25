/* #/settings — profile, pace (with Custom and rest days), order, theme, text size, motion, revision mode,
   focus timer, backup and restore (export, import with Replace or Merge, one undo), notes export, the .ics
   calendar, print and a guarded reset. #/settings/sources — Versions & sources. */
(function (root) {
  'use strict';
  const SD = root.SD;
  const U = SD.util;
  const { html } = U;
  const icon = (n, o) => SD.ui.icon(n, o);

  function section(id, title, ic, body, o) {
    return html`<section class="card settings-card${o && o.danger ? ' is-danger' : ''}" id="${id}" aria-labelledby="${id}-h"><h2 class="card-title" id="${id}-h">${icon(ic, { size: 20 })}${title}</h2>
      ${o && o.sub ? html`<p class="card-sub">${o.sub}</p>` : ''}<div class="settings-body">${body}</div></section>`;
  }
  function storageLine() {
    const st = SD.store;
    if (st.blocked) return html`<p class="storage-line is-warn">${icon('alert', { size: 18 })}<span><strong>Memory only.</strong> This browser blocks storage for the file: export your progress before you close the tab.</span></p>`;
    if (st.quotaFull) return html`<p class="storage-line is-danger">${icon('alert', { size: 18 })}<span><strong>Storage is full.</strong> The latest changes are not saved: export now.</span></p>`;
    const kb = Math.max(1, Math.round((st.bytes || JSON.stringify(st.data).length) / 1024));
    return html`<p class="storage-line">${icon('lock', { size: 18 })}<span>Saved in this browser under <code>${st.key}</code> (${kb} KB). Nothing leaves your device.</span></p>`;
  }
  function undoLine() {
    const u = SD.store.undoInfo();
    if (!u) return '';
    const when = `${U.fmtShort(u.at)}, ${U.fmtTime(u.at)}`;
    return html`<div class="undo-box"><p>${icon('reset', { size: 18 })}<span>You can undo the last ${u.kind === 'reset' ? 'reset' : 'import'} (${when}) once.</span></p>${SD.ui.button({ label: u.kind === 'reset' ? 'Undo reset' : 'Undo import', kind: 'secondary', size: 'sm', icon: 'reset', act: 'undo', testid: 'undo' })}</div>`;
  }
  function restDays(s) {
    const list = (s.restDays || []).filter((d) => d >= U.addDays(U.todayISO(), -30));
    return html`<div class="rest-days"><p class="field-label">Rest days</p><p class="field-hint">Days with nothing planned. Rest days never break your streak.</p>
      ${list.length ? html`<ul class="rest-list" role="list">${list.map((d) => html`<li class="rest-chip">${U.fmtShort(d, { year: true })}<button type="button" class="rest-x" data-act="rest-remove" data-date="${d}" aria-label="Remove rest day ${U.fmtDate(d)}">${icon('x', { size: 14 })}</button></li>`)}</ul>` : ''}
      <div class="rest-add"><label class="visually-hidden" for="rest-date">Add a rest day</label><input class="input" type="date" id="rest-date" min="${U.todayISO()}">${SD.ui.button({ label: 'Add rest day', kind: 'secondary', act: 'rest-add' })}</div></div>`;
  }

  function render(rootEl) {
    const paint = () => {
      const d = SD.store.data;
      const s = d.settings;
      const p = d.profile;
      const H = SD.screens.helpers;
      rootEl.innerHTML = String(html`${SD.ui.pageHead({ eyebrow: 'Settings', title: 'Settings', lead: 'Your profile, plan, appearance and data. Changes save as you make them.', testid: 'settings-head' })}
        <div class="settings">
        ${section('profile', 'Profile', 'user', html`<div class="form-grid">
          ${SD.ui.field({ id: 's-name', label: 'Name', value: p.name, attrs: { maxlength: 60, autocomplete: 'given-name', 'data-testid': 's-name' } })}
          ${SD.ui.field({ id: 's-start', label: 'Start date', type: 'date', value: p.startDate, hint: 'Day 1 of the plan.' })}
          ${SD.ui.field({ id: 's-target', label: 'Target date', optional: true, type: 'date', value: p.targetDate || '', hint: 'An interview date, for example.' })}</div>`)}
        ${section('plan', 'Plan', 'plan', html`<div class="field"><span class="field-label" aria-hidden="true">Pace</span>${SD.ui.segmented({ name: 's-pace', label: 'Pace', options: H.paceOptions(s), value: s.pace, testid: 's-pace' })}
            <p class="field-hint">${(H.paceOptions(s).find((x) => x.value === s.pace) || {}).hint}. ${SD.plan.projected().finish ? `Projected finish: ${U.fmtDate(SD.plan.projected().finish)}.` : ''}</p></div>
          ${s.pace === 'custom' ? H.customGrid('s-c', s.custom) : ''}
          <div class="field"><span class="field-label" aria-hidden="true">Order</span>${SD.ui.segmented({ name: 's-order', label: 'Order', options: [{ value: 'standard', label: 'Standard' }, { value: 'lldFirst', label: 'LLD first' }], value: s.order })}
            <p class="field-hint">LLD first: modules 1 and 2, then 9 and 10, then 3 to 8.</p></div>
          ${restDays(s)}`)}
        ${section('appearance', 'Appearance', 'eye', html`<div class="settings-grid">
          <div class="field"><span class="field-label" aria-hidden="true">Theme</span>${SD.ui.segmented({ name: 's-theme', label: 'Theme', options: [{ value: 'light', label: 'Light', icon: 'sun' }, { value: 'dark', label: 'Dark', icon: 'moon' }, { value: 'system', label: 'System', icon: 'system' }], value: s.theme, testid: 's-theme' })}</div>
          <div class="field"><span class="field-label" aria-hidden="true">Text size</span>${SD.ui.segmented({ name: 's-text', label: 'Text size', options: [{ value: 's', label: 'S' }, { value: 'm', label: 'M' }, { value: 'l', label: 'L' }], value: s.textSize, testid: 's-text' })}</div>
          <div class="field"><span class="field-label" aria-hidden="true">Motion</span>${SD.ui.segmented({ name: 's-motion', label: 'Motion', options: [{ value: 'system', label: 'System' }, { value: 'reduce', label: 'Reduce' }, { value: 'full', label: 'Full' }], value: s.motion })}</div></div>
          ${SD.ui.switchField({ id: 's-revision', label: 'Revision mode', checked: s.revision, hint: 'Hides long explanations and keeps interview answers, traps, key tables, quick recall and cheat sheets. Also on the ⚡ button.', testid: 's-revision' })}`)}
        ${section('timer', 'Focus timer', 'timer', html`<div class="field"><span class="field-label" aria-hidden="true">Focus length</span>${SD.ui.segmented({ name: 's-timer', label: 'Focus length', options: [{ value: '25', label: '25 minutes' }, { value: '50', label: '50 minutes' }], value: String(s.timerMinutes) })}
          <p class="field-hint">Each focus block is followed by a 5-minute break. The minutes are logged to the session you are in.</p></div>`)}
        ${section('backup', 'Backup and restore', 'download', html`${storageLine()}
          <div class="btn-row">${SD.ui.button({ label: 'Export progress (.json)', icon: 'download', kind: 'primary', act: 'export', testid: 'export' })}
          ${SD.ui.button({ label: 'Import progress', icon: 'upload', kind: 'secondary', act: 'import', testid: 'import' })}
          <input type="file" id="import-file" accept=".json,application/json" class="visually-hidden" tabindex="-1" aria-hidden="true" data-testid="import-file"></div>
          <p class="field-hint">Export regularly, and before you clear the browser or move to another computer. Import shows what will change and lets you replace or merge.</p>
          ${undoLine()}`)}
        ${section('exports', 'Notes, calendar and print', 'calendar', html`<div class="btn-row">
          ${SD.ui.button({ label: 'Export notes (Markdown)', icon: 'notes', kind: 'secondary', act: 'notes' })}
          ${SD.ui.button({ label: 'Calendar file (.ics)', icon: 'calendar', kind: 'secondary', act: 'ics' })}
          ${SD.ui.button({ label: 'Print the plan', icon: 'printer', kind: 'secondary', act: 'print-plan' })}</div>
          <p class="field-hint">The calendar file holds one all-day event per planned session. Dates are projections: export again after you change the pace.</p>`)}
        ${section('about', 'Versions and sources', 'info', html`<p>Versions, public figures and their sources, each with the date it was checked.</p>${SD.ui.button({ label: 'Open Versions & sources', href: '#/settings/sources', kind: 'secondary', iconRight: 'chevron' })}`)}
        ${section('reset', 'Reset', 'trash', html`<p>Deletes your progress in this browser and starts the course again. You get the chance to download a backup first, and you can undo the reset once.</p>
          ${SD.ui.button({ label: 'Reset progress…', kind: 'danger', act: 'reset', testid: 'reset' })}`, { danger: true })}
        </div>`);
      SD.layout.tocFrom(rootEl, '.settings-card > h2');
    };

    const save = (fn, info) => { SD.store.update(fn, info); SD.layout.applySettings(); };
    const refocus = (sel) => { paint(); const el = rootEl.querySelector(sel); if (el) el.focus(); };
    const onChange = (e) => {
      const t = e.target;
      const v = t.value;
      switch (t.name || t.id) {
        case 's-name': save((d) => { d.profile.name = String(v).trim().slice(0, 60) || 'Purvam'; }); break;
        case 's-start': if (U.isDateStr(v)) save((d) => { d.profile.startDate = v; }); break;
        case 's-target': save((d) => { d.profile.targetDate = U.isDateStr(v) ? v : null; }); break;
        case 's-pace': save((d) => { d.settings.pace = v; }, { settings: 'pace' }); refocus(`input[name="s-pace"][value="${v}"]`); break;
        case 's-order': save((d) => { d.settings.order = v; }, { settings: 'order' }); refocus(`input[name="s-order"][value="${v}"]`); break;
        case 's-theme': save((d) => { d.settings.theme = v; }, { settings: 'theme' }); break;
        case 's-text': save((d) => { d.settings.textSize = v; }, { settings: 'textSize' }); break;
        case 's-motion': save((d) => { d.settings.motion = v; }, { settings: 'motion' }); break;
        case 's-timer': save((d) => { d.settings.timerMinutes = Number(v) === 50 ? 50 : 25; }); if (SD.timer) SD.timer.setLength(Number(v)); break;
        case 's-revision': save((d) => { d.settings.revision = t.checked; }, { settings: 'revision' }); break;
        case 'import-file': if (t.files && t.files[0]) importFile(t.files[0]).finally(() => { t.value = ''; }); break;
        default:
          if (t.dataset.day) { save((d) => { d.settings.custom[t.dataset.day] = Number(v); }, { settings: 'custom' }); refocus(`#s-c-${t.dataset.day}`); }
      }
    };
    const onClick = async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const a = b.dataset.act;
      if (a === 'export') { SD.store.exportFile(); SD.ui.toast('Progress exported. Keep the file somewhere safe.', 'ok'); }
      else if (a === 'import') rootEl.querySelector('#import-file').click();
      else if (a === 'undo') {
        const u = SD.store.undoInfo();
        if (u && SD.store.undo()) { SD.ui.toast(u.kind === 'reset' ? 'Reset undone: your progress is back.' : 'Import undone: your previous progress is back.', 'ok'); paint(); }
      } else if (a === 'notes') { SD.notes.exportMarkdown(); SD.ui.toast('Notes exported as Markdown.', 'ok'); }
      else if (a === 'ics') { U.download('system-design-course-plan.ics', SD.plan.ics(), 'text/calendar;charset=utf-8'); SD.ui.toast('Calendar file saved.', 'ok'); }
      else if (a === 'print-plan') { SD.router.go('#/plan'); setTimeout(() => root.print(), 300); }
      else if (a === 'rest-add') {
        const inp = rootEl.querySelector('#rest-date');
        if (U.isDateStr(inp.value)) { save((d) => { d.settings.restDays = U.uniq(d.settings.restDays.concat([inp.value])).sort(); }, { settings: 'restDays' }); refocus('#rest-date'); SD.ui.toast(`${U.fmtDate(inp.value)} is a rest day.`, 'ok'); }
        else inp.focus();
      } else if (a === 'rest-remove') { save((d) => { d.settings.restDays = d.settings.restDays.filter((x) => x !== b.dataset.date); }, { settings: 'restDays' }); refocus('#rest-date'); }
      else if (a === 'reset') resetFlow();
    };
    rootEl.addEventListener('change', onChange);
    rootEl.addEventListener('click', onClick);
    const offReplaced = SD.store.on('replaced', () => { if (SD.router.current() && SD.router.current().name === 'settings') paint(); });
    paint();
    return () => { rootEl.removeEventListener('change', onChange); rootEl.removeEventListener('click', onClick); offReplaced(); };
  }

  async function importFile(file) {
    let obj;
    try {
      const text = await U.readFile(file);
      obj = JSON.parse(text);
    } catch (e) {
      await SD.ui.dialog({ title: 'This file cannot be imported', size: 'sm', body: html`<p>“${file.name}” is not a valid JSON file. Choose a file made with <strong>Export progress</strong>.</p>`, actions: [{ label: 'Close', value: null, kind: 'primary' }] });
      return;
    }
    const v = SD.store.validateImport(obj);
    if (!v.ok) {
      await SD.ui.dialog({ title: 'This file cannot be imported', size: 'sm', testid: 'import-error', body: html`<p>Nothing was changed. The file has these problems:</p><ul>${v.errors.map((x) => html`<li>${x}</li>`)}</ul>`, actions: [{ label: 'Close', value: null, kind: 'primary' }] });
      return;
    }
    const rows = SD.store.summarize(SD.store.data, v.data);
    const changed = rows.filter((r) => r.changed).length;
    const body = html`<p>${changed ? `${U.plural(changed, 'item')} differ from what this browser has.` : 'The file matches what this browser has.'} Exported ${obj.exportedAt ? U.fmtDate(obj.exportedAt) : 'at an unknown date'}.</p>
      <div class="table-wrap" tabindex="0" role="region" aria-label="What will change"><table class="import-table"><thead><tr><th scope="col">Item</th><th scope="col">This browser</th><th scope="col">The file</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr class="${r.changed ? 'is-changed' : ''}"><th scope="row">${r.label}</th><td>${String(r.from)}</td><td>${String(r.to)}${r.changed ? html` <span class="visually-hidden">(changes)</span>` : ''}</td></tr>`)}</tbody></table></div>
      <p class="field-hint"><strong>Replace</strong> makes this browser match the file. <strong>Merge</strong> keeps everything from both: the more advanced session status, the newer flashcard state and every quiz attempt; your profile and settings stay as they are. Either way you can undo once.</p>`;
    const mode = await SD.ui.dialog({
      title: 'Import progress', size: 'lg', body, testid: 'import-dialog',
      actions: [{ label: 'Cancel', value: null, kind: 'ghost' }, { label: 'Merge', value: 'merge', kind: 'secondary', testid: 'import-merge' }, { label: 'Replace', value: 'replace', kind: 'primary', testid: 'import-replace' }],
    });
    if (!mode) return;
    SD.store.importJSON(obj, mode);
    SD.layout.applySettings();
    SD.ui.toast(mode === 'merge' ? 'Progress merged.' : 'Progress replaced with the file.', 'ok', {
      action: { label: 'Undo', onClick: () => { SD.store.undo(); SD.ui.toast('Import undone.', 'ok'); SD.router.refresh(); } },
    });
    SD.router.refresh();
  }

  async function resetFlow() {
    const body = html`<p>This deletes all progress in this browser: sessions, notes, flashcards, quizzes and settings. You can undo it once.</p>
      <div class="callout callout-tip"><p class="callout-title">Keep a backup</p><p>Download your progress first, so it is never lost.</p>
      <p>${SD.ui.button({ label: 'Download a backup', icon: 'download', kind: 'secondary', size: 'sm', act: 'reset-backup' })}</p></div>
      ${SD.ui.field({ id: 'reset-confirm', label: 'Type RESET to confirm', attrs: { autocomplete: 'off', spellcheck: 'false', 'data-testid': 'reset-input' } })}`;
    const v = await SD.ui.dialog({
      title: 'Reset progress?', size: 'sm', body, testid: 'reset-dialog', initialFocus: '#reset-confirm',
      actions: [{ label: 'Cancel', value: null }, { label: 'Reset everything', value: 'reset', kind: 'danger', disabled: true, testid: 'reset-confirm-btn' }],
      onOpen(d) {
        const inp = d.querySelector('#reset-confirm');
        const btn = d.querySelector('[data-testid="reset-confirm-btn"]');
        inp.addEventListener('input', () => { btn.disabled = inp.value.trim() !== 'RESET'; });
        d.addEventListener('click', (e) => { if (e.target.closest('[data-act="reset-backup"]')) { SD.store.exportFile(); SD.ui.toast('Backup downloaded.', 'ok'); } });
      },
    });
    if (v !== 'reset') return;
    if (SD.timer) SD.timer.reset();
    SD.store.reset();
    SD.layout.applySettings();
    SD.ui.toast('Progress reset. The course starts fresh.', 'neutral', { action: { label: 'Undo', onClick: () => { SD.store.undo(); SD.layout.applySettings(); SD.ui.toast('Reset undone.', 'ok'); SD.router.go('#/settings'); } }, timeout: 12000 });
    SD.router.go('#/welcome');
  }

  // ------------------------------------------------------------------ Versions & sources
  function renderSources(rootEl) {
    const C = SD.C;
    const meta = C.meta || {};
    const counts = meta.counts || {};
    const groups = U.groupBy(C.sources || [], (s) => s.group || 'Other');
    const link = (url, text) => (url && /^https:\/\//.test(url) ? html`<a href="${url}" target="_blank" rel="noopener noreferrer">${text || url}</a>` : text || '');
    const facts = C.facts || [];
    rootEl.innerHTML = String(html`${SD.ui.pageHead({
      crumbs: [{ label: 'Settings', href: '#/settings' }, { label: 'Versions & sources' }], eyebrow: 'Settings', title: 'Versions and sources',
      lead: 'The versions, public figures and sources the course relies on, each with the date it was checked. Public figures are calibration data, not descriptions of any company’s systems.',
    })}
      <section class="card" aria-labelledby="build-h"><h2 class="card-title" id="build-h">${icon('info', { size: 20 })}This file</h2>
        <dl class="kv">
          <div><dt>Built</dt><dd>${meta.builtAt ? `${U.fmtDate(meta.builtAt)}, ${U.fmtTime(meta.builtAt)}` : '–'}${meta.dev ? html` ${SD.ui.badge('Dev build', 'warn')}` : ''}</dd></div>
          <div><dt>Figures dated</dt><dd>${meta.factsDated ? U.fmtDate(meta.factsDated) : '–'}</dd></div>
          ${meta.checkedAt ? html`<div><dt>Sources checked</dt><dd>${U.fmtDate(meta.checkedAt)}</dd></div>` : ''}
          <div><dt>Java</dt><dd>${meta.java || '25'}</dd></div>
          <div><dt>Content</dt><dd>${U.plural(counts.sessions || C.sessions.length, 'session')}, ${U.plural(counts.lessons || 0, 'lesson')}, ${U.plural(counts.questions || 0, 'interview question')}, ${U.plural(counts.glossary || 0, 'glossary term')}, ${U.plural(counts.cards || 0, 'flashcard')}</dd></div>
          <div><dt>Storage key</dt><dd><code>${meta.storageKey || SD.store.key}</code></dd></div></dl></section>
      <section class="card" aria-labelledby="src-h"><h2 class="card-title" id="src-h">${icon('reference', { size: 20 })}Versions and sources</h2>
        ${groups.size ? Array.from(groups.entries()).map(([g, list]) => html`<h3 class="h-sub">${g}</h3>${SD.ui.table({
          caption: g, cls: 'sources-table',
          columns: [
            { label: 'Name', render: (r) => html`<strong>${r.name}</strong>` },
            { label: 'Value', render: (r) => r.value || '' },
            { label: 'Checked', render: (r) => (r.checked ? U.fmtShort(r.checked, { year: true }) : '–') },
            { label: 'Source', render: (r) => link(r.url, r.url ? new URL(r.url).hostname.replace(/^www\./, '') : '') },
            { label: 'Note', render: (r) => r.note || '' },
          ], rows: list,
        })}`) : SD.ui.empty({ title: 'No sources in this build', body: 'They come from src/content/sources.yaml.', compact: true })}</section>
      <section class="card" aria-labelledby="facts-h"><div class="card-head"><h2 class="card-title" id="facts-h">${icon('progress', { size: 20 })}Numbers to know</h2>${SD.ui.badge('Calibration data', 'blue')}</div>
        ${facts.length ? SD.ui.table({
          caption: 'Numbers to know', cls: 'facts-table',
          columns: [
            { label: 'Figure', render: (f) => html`<strong>${f.label || f.id}</strong>${f.period ? html`<br><span class="muted small">${f.period}</span>` : ''}` },
            { label: 'Value', align: 'right', render: (f) => html`<span class="nums">${f.value}${f.unit ? ` ${f.unit}` : ''}</span>` },
            { label: 'Source', render: (f) => link(f.url, f.source || f.url) },
            { label: 'Published', render: (f) => (f.published ? U.fmtShort(f.published, { year: true }) : '–') },
            { label: 'Checked', render: (f) => (f.checked ? U.fmtShort(f.checked, { year: true }) : '–') },
          ], rows: facts,
        }) : SD.ui.empty({ title: 'No figures in this build', body: 'They come from src/content/facts.yaml.', compact: true })}</section>`);
    return null;
  }

  SD.router.register('settings', render, { title: 'Settings', nav: 'settings' });
  SD.router.register('settings/sources', renderSources, { title: 'Versions & sources', nav: 'settings' });
  SD.screens.settings = render;
  SD.screens.sources = renderSources;
})(typeof window !== 'undefined' ? window : globalThis);
