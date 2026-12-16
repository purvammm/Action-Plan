/* Settings, onboarding, reminders (ICS), backup/restore, privacy and reset. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store, A = AOB.audio;
  const V = AOB.views;
  const st = () => S.state;
  const N = D.meta.programDays;

  /* ----- ICS calendar reminders ----- */
  const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  /* RFC 5545 line folding: at most 75 octets per line (UTF-8), continuation lines start with a space. */
  const enc = new TextEncoder();
  function fold(line) {
    const out = []; let cur = '', bytes = 0, limit = 75;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (bytes + b > limit) { out.push(cur); cur = ' '; bytes = 1; limit = 75; }
      cur += ch; bytes += b;
    }
    out.push(cur);
    return out.join('\r\n');
  }
  const slotText = {
    wake: ['Wake practice', 'Before your phone: check in, one gratitude, your identity line, choose one action.'],
    morning: ['Morning practice', 'Meditation, today\u2019s featured exercise and an if-then plan.'],
    midday: ['Midday reset', 'One-minute reset and a quick check: has your meaningful action happened?'],
    evening: ['Evening review', 'Three lines: did, noticed, next. One gratitude. Tomorrow\u2019s first step.'],
    bed: ['Bedtime', 'Release the day and your restful bedtime practice. Sleep comes first.']
  };
  V.buildICS = function (slots, alarm) {
    const t = st().profile.times;
    const cur = P.today();
    const startKey = cur.day >= 1 && cur.day <= N ? U.todayKey() : P.dateOf(1);
    const remaining = cur.day >= 1 && cur.day <= N ? N - cur.day + 1 : N;
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const ymd = startKey.replace(/-/g, '');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Art of Becoming//60-Day Journey//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:The Art of Becoming'];
    const timeKey = { wake: 'wake', morning: 'morning', midday: 'midday', evening: 'evening', bed: 'bed' };
    for (const s of slots) {
      const hm = (t[timeKey[s]] || '07:00').replace(':', '') + '00';
      L.push('BEGIN:VEVENT', 'UID:aob-' + s + '-' + ymd + '@art-of-becoming.local', 'DTSTAMP:' + stamp, 'DTSTART:' + ymd + 'T' + hm, 'DURATION:PT10M', 'RRULE:FREQ=DAILY;COUNT=' + remaining,
        'SUMMARY:' + icsEsc(slotText[s][0] + ' · The Art of Becoming'), 'DESCRIPTION:' + icsEsc(slotText[s][1] + ' Open the app for today\u2019s details.'), 'TRANSP:TRANSPARENT');
      if (alarm) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(slotText[s][0]), 'TRIGGER:PT0M', 'END:VALARM');
      L.push('END:VEVENT');
    }
    for (const n of D.reviewDays) {
      const dk = P.dateOf(n);
      if (U.diffDays(U.todayKey(), dk) < 0) continue;
      const hm = (t.evening || '21:00').replace(':', '') + '00';
      L.push('BEGIN:VEVENT', 'UID:aob-review-' + n + '-' + ymd + '@art-of-becoming.local', 'DTSTAMP:' + stamp, 'DTSTART:' + dk.replace(/-/g, '') + 'T' + hm, 'DURATION:PT15M',
        'SUMMARY:' + icsEsc((n === 30 ? '30-day review' : n === 60 ? 'Day 60 assessment' : 'Weekly review') + ' (Day ' + n + ')'), 'DESCRIPTION:' + icsEsc('Open Progress → Reviews in the app.'), 'END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  };

  /* ----- Onboarding ----- */
  V.onboarding = function () {
    const draft = { name: st().profile.name || D.meta.defaultName, start: st().profile.startDate || U.todayKey(), times: Object.assign({}, st().profile.times), mode: st().profile.mode || 'std' };
    const out = h('div', { class: 'stack' });
    out.append(h('section', { class: 'card hero' }, h('div', { class: 'row' }, UI.brandMark(), h('div', { class: 'eyebrow', style: { margin: 0 } }, D.meta.subtitle)), h('h1', null, 'Welcome to The Art of Becoming'),
      h('p', null, 'A 60-day practice that combines manifestation teachings with what psychology knows about habits, emotions and action. One method, a few minutes a day, with a record of what actually happens.'),
      h('ul', { class: 'small' }, h('li', null, 'Every day has a clear routine in three sizes: Minimum (5–10 min), Standard (25–35) and Deep (45–60).'), h('li', null, 'Everything you write stays on this device. No account, no tracking.'), h('li', null, 'Missed days are fine. You can continue on schedule or shift the dates.'))));
    const nameInp = h('input', { type: 'text', value: draft.name, maxlength: 40 }); nameInp.addEventListener('input', () => { draft.name = nameInp.value; });
    const dateInp = h('input', { type: 'date', value: draft.start }); dateInp.addEventListener('change', () => { draft.start = dateInp.value; });
    const times = h('div', { class: 'grid two' }, Object.keys(draft.times).map((k) => { const inp = h('input', { type: 'time', value: draft.times[k] }); inp.addEventListener('change', () => { draft.times[k] = inp.value; }); return UI.field({ wake: 'Wake up', morning: 'Morning practice', midday: 'Midday break', evening: 'Evening review', bed: 'Bedtime' }[k], inp); }));
    out.append(h('section', { class: 'card' }, h('h2', null, 'A few details'), UI.field('Your name', nameInp), UI.field('Programme start date', dateInp, 'Day 1 falls on this date. You can change it later.'),
      h('h3', null, 'Your usual times'), h('p', { class: 'small muted' }, 'Used to suggest what to do next and for optional calendar reminders.'), times,
      h('div', { class: 'field-label' }, 'Default routine mode'), UI.seg(['min', 'std', 'deep'].map((m) => ({ value: m, label: D.modes[m].name, sub: D.modes[m].range })), draft.mode, (m) => { draft.mode = m; }, 'Default mode')));
    out.append(h('section', { class: 'card soft' }, h('h3', null, 'Privacy and saving'), h('p', { class: 'small' }, 'Your entries are saved in this browser only. They can be lost if browser data is cleared, if you use private browsing, or on iPhone if the file is opened from the Files app preview. Export a backup each week from Settings. See Settings → Storage and privacy for iPhone instructions.')));
    out.append(h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => {
      S.update((s) => { s.profile.name = (draft.name || '').trim() || D.meta.defaultName; if (U.isKey(draft.start)) s.profile.startDate = draft.start; s.profile.times = draft.times; s.profile.mode = draft.mode; s.onboarded = true; });
      S.saveNow(); UI.toast('Welcome, ' + S.state.profile.name + '.');
      if (location.hash === '#/today') AOB.app.render({ top: true }); else location.hash = '#/today';
    } }, 'Begin my journey')));
    return out;
  };

  /* ----- Settings ----- */
  V.settings = function (params) {
    const s = st();
    const out = h('div', { class: 'stack' });
    out.append(UI.pageHead('Settings', 'Personalise the programme, back up your data and understand how storage works.'));

    // Profile
    const nameInp = UI.input(s.profile.name, (v) => { S.update((x) => { x.profile.name = v.trim() || D.meta.defaultName; }); AOB.app.updateHeader(); }, { maxlength: 40 });
    const dateInp = h('input', { type: 'date', value: s.profile.startDate });
    dateInp.addEventListener('change', async () => {
      if (!U.isKey(dateInp.value)) return;
      const hasData = Object.keys(s.days).length > 0;
      if (hasData && !(await UI.confirm('Change the start date?', 'Your entries stay attached to their programme days (Day 1, Day 2 …); only the calendar dates move. Date shifts you made earlier will be cleared.', 'Change start date'))) { dateInp.value = s.profile.startDate; return; }
      S.update((x) => { x.profile.startDate = dateInp.value; x.profile.shifts = []; });
      UI.toast('Start date updated.'); AOB.app.render();
    });
    const times = h('div', { class: 'grid two' }, Object.keys(s.profile.times).map((k) => { const inp = h('input', { type: 'time', value: s.profile.times[k] }); inp.addEventListener('change', () => S.update((x) => { x.profile.times[k] = inp.value; })); return UI.field({ wake: 'Wake up', morning: 'Morning practice', midday: 'Midday break', evening: 'Evening review', bed: 'Bedtime' }[k], inp); }));
    const imag = h('select', null, [['', 'Not set'], ['visual', 'Visual (pictures)'], ['verbal', 'Verbal (words and sounds)'], ['feeling', 'Feeling (sensations)'], ['conceptual', 'Conceptual (knowing, little imagery)']].map(([v, l]) => h('option', { value: v, selected: s.profile.imagery === v }, l)));
    imag.addEventListener('change', () => S.update((x) => { x.profile.imagery = imag.value; }));
    const wd = h('select', null, ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => h('option', { value: i, selected: Number(s.profile.reviewWeekday) === i }, d)));
    wd.addEventListener('change', () => S.update((x) => { x.profile.reviewWeekday = Number(wd.value); }));
    out.append(UI.disc('Profile and programme', h('div', null, UI.field('Name', nameInp), UI.field('Programme start date', dateInp, 'Day 1 is on this date. Current: Day ' + P.currentDay() + '.'), h('h4', null, 'Usual times'), times,
      h('div', { class: 'field-label' }, 'Default routine mode'), UI.seg(['min', 'std', 'deep'].map((m) => ({ value: m, label: D.modes[m].name, sub: D.modes[m].range })), s.profile.mode, (m) => S.update((x) => { x.profile.mode = m; }), 'Default mode'),
      h('div', { style: { height: '12px' } }), UI.field('Imagery style', imag, 'Shapes the suggestions for visualisation exercises.'),
      UI.field('Weekly review day (after Day 60)', wd),
      UI.field('My long-term routine (maintenance)', UI.textarea(s.profile.maintenance || '', (v) => S.update((x) => { x.profile.maintenance = v; }), { rows: 4, placeholder: 'Daily: … Weekly: … Monthly: …' }), 'Designed on Day 58. Shown on the Today page after Day 60.')), { id: 'set-profile', open: params[0] !== 'privacy', icon: 'self' }));

    // Appearance
    const scale = h('input', { type: 'range', min: 0.9, max: 1.4, step: 0.05, value: s.settings.scale, 'aria-label': 'Text size' });
    const scaleLab = h('span', { class: 'pill' }, Math.round(s.settings.scale * 100) + '%');
    scale.addEventListener('input', () => { scaleLab.textContent = Math.round(scale.value * 100) + '%'; S.update((x) => { x.settings.scale = Number(scale.value); }); AOB.app.applyPrefs(); });
    const contrast = h('input', { type: 'checkbox', checked: s.settings.contrast }); contrast.addEventListener('change', () => { S.update((x) => { x.settings.contrast = contrast.checked; }); AOB.app.applyPrefs(); });
    const streak = h('input', { type: 'checkbox', checked: s.settings.streak }); streak.addEventListener('change', () => S.update((x) => { x.settings.streak = streak.checked; }));
    out.append(UI.disc('Appearance and accessibility', h('div', null,
      h('div', { class: 'field-label' }, 'Theme'), UI.seg([{ value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }], s.settings.theme, (v) => { S.update((x) => { x.settings.theme = v; }); AOB.app.applyPrefs(); }, 'Theme'),
      h('div', { class: 'field', style: { marginTop: '14px' } }, h('span', { class: 'field-label' }, 'Text size'), h('div', { class: 'row nowrap' }, scale, scaleLab)),
      h('div', { class: 'field-label' }, 'Motion'), UI.seg([{ value: 'auto', label: 'Follow device' }, { value: 'reduce', label: 'Reduce' }, { value: 'allow', label: 'Allow' }], s.settings.motion, (v) => { S.update((x) => { x.settings.motion = v; }); AOB.app.applyPrefs(); }, 'Motion'),
      h('label', { class: 'row', style: { marginTop: '14px' } }, contrast, h('span', null, 'Higher contrast text and borders')),
      h('label', { class: 'row', style: { marginTop: '8px' } }, streak, h('span', null, 'Show the consistency chain (“never miss twice”) in Progress'))), { id: 'set-appearance', icon: 'sun' }));

    // Sound & voice
    const bell = h('input', { type: 'checkbox', checked: s.settings.bell }); bell.addEventListener('change', () => S.update((x) => { x.settings.bell = bell.checked; }));
    const vol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.settings.volume, 'aria-label': 'Bell volume' }); vol.addEventListener('input', () => S.update((x) => { x.settings.volume = Number(vol.value); }));
    const voiceSel = h('select', { 'aria-label': 'Voice' }, h('option', { value: '' }, 'Default voice'), A.voices().map((v) => h('option', { value: v.voiceURI, selected: v.voiceURI === s.settings.voice }, v.name + ' (' + v.lang + ')')));
    voiceSel.addEventListener('change', () => S.update((x) => { x.settings.voice = voiceSel.value; }));
    const rate = h('input', { type: 'range', min: 0.6, max: 1.2, step: 0.05, value: s.settings.rate, 'aria-label': 'Speaking speed' }); rate.addEventListener('input', () => S.update((x) => { x.settings.rate = Number(rate.value); }));
    const pitch = h('input', { type: 'range', min: 0.7, max: 1.3, step: 0.05, value: s.settings.pitch, 'aria-label': 'Voice pitch' }); pitch.addEventListener('input', () => S.update((x) => { x.settings.pitch = Number(pitch.value); }));
    out.append(UI.disc('Sound and voice', h('div', null,
      h('label', { class: 'row' }, bell, h('span', null, 'Soft bell at the start and end of sessions')), UI.field('Bell volume', vol), h('button', { class: 'btn small', onclick: () => { A.unlock(); A.bell(1); } }, 'Test bell'),
      h('h4', { style: { marginTop: '14px' } }, 'Voice guide (text-to-speech)'),
      A.ttsSupported() ? h('div', null, UI.field('Voice', voiceSel, 'Voices come from your device. Install more in your system settings.'), UI.field('Speaking speed', rate), UI.field('Pitch', pitch), h('button', { class: 'btn small', onclick: () => { A.stopSpeech(); A.speak('Take a slow breath. This is how the guide will sound.'); } }, UI.icon('voice'), 'Test voice'))
        : h('p', { class: 'small muted' }, 'Text-to-speech isn\u2019t available in this browser. Meditation scripts are always readable on screen.')), { id: 'set-sound', icon: 'voice' }));

    // Durations
    const durInput = (it, m) => {
      const key = it.id + ':' + m;
      const inp = h('input', { type: 'number', min: 0, max: 90, step: 1, value: s.settings.durations[key] ?? '', placeholder: String(it.minutes[m]), 'aria-label': P.itemTitle(it, P.day(1)) + ' ' + D.modes[m].name + ' minutes', style: { width: '78px' } });
      inp.addEventListener('change', () => S.update((x) => { if (inp.value === '') delete x.settings.durations[key]; else x.settings.durations[key] = U.clamp(Number(inp.value), 0, 90); }));
      return inp;
    };
    const durRow = (it) => h('tr', null,
      h('td', null, P.itemTitle(it, P.day(P.currentDay())), it.dynamic === 'meditation' || it.dynamic === 'feature' ? h('div', { class: 'small muted' }, 'Default varies by day') : null),
      ['min', 'std', 'deep'].map((m) => h('td', null, (m in it.minutes) ? durInput(it, m) : '—')));
    const dthead = h('thead', null, h('tr', null, h('th', null, 'Practice'), h('th', null, 'Minimum'), h('th', null, 'Standard'), h('th', null, 'Deep')));
    const dtable = h('div', { class: 'table-wrap' }, h('table', null, dthead, h('tbody', null, D.items.filter((it) => !it.realWorld).map(durRow))));
    out.append(UI.disc('Practice durations', h('div', null, h('p', { class: 'small muted' }, 'Leave a box empty to use the programme\u2019s default. Overrides apply to every day.'), dtable, h('div', { class: 'btn-row' }, h('button', { class: 'btn small', onclick: () => { S.update((x) => { x.settings.durations = {}; }); UI.toast('Durations reset to defaults.'); AOB.app.render(); } }, 'Reset all durations'))), { id: 'set-durations', icon: 'clock' }));

    // Reminders
    const chosen = { wake: true, morning: false, midday: true, evening: true, bed: false };
    let alarm = true;
    const remBoxes = h('div', { class: 'stack-sm' }, Object.keys(chosen).map((k) => { const cb = h('input', { type: 'checkbox', checked: chosen[k] }); cb.addEventListener('change', () => { chosen[k] = cb.checked; }); return h('label', { class: 'row' }, cb, h('span', null, slotText[k][0] + ' at ' + s.profile.times[k])); }));
    const alarmBox = h('input', { type: 'checkbox', checked: true }); alarmBox.addEventListener('change', () => { alarm = alarmBox.checked; });
    out.append(UI.disc('Calendar reminders', h('div', null,
      h('p', { class: 'small' }, 'Browsers can\u2019t reliably send notifications from a local file, so reminders are delivered by your calendar app instead. Download the file and open it: iPhone and Android add the events to your calendar; on a computer, import it into Google Calendar, Outlook or Apple Calendar.'),
      remBoxes, h('label', { class: 'row', style: { marginTop: '8px' } }, alarmBox, h('span', null, 'Include an alert at the event time')), h('p', { class: 'small muted' }, 'Review-day reminders are included. If you shift your programme dates, download a fresh file and delete the old events.'),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn primary small', onclick: () => { const slots = Object.keys(chosen).filter((k) => chosen[k]); if (!slots.length) { UI.toast('Choose at least one reminder.'); return; } U.download('art-of-becoming-reminders.ics', V.buildICS(slots, alarm), 'text/calendar;charset=utf-8'); UI.toast('Calendar file downloaded.'); } }, UI.icon('calendar'), 'Download reminders (.ics)'))), { id: 'set-reminders', icon: 'calendar' }));

    // Backup
    const file = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr-only', id: 'import-file' });
    file.addEventListener('change', () => { const f = file.files && file.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => importText(String(r.result)); r.onerror = () => UI.toast('Could not read that file.'); r.readAsText(f); file.value = ''; });
    out.append(UI.disc('Backup and restore', h('div', null,
      h('p', { class: 'small' }, 'Last backup: ' + (s.settings.lastBackup ? U.fmtDateTime(s.settings.lastBackup) : 'never') + '. A backup is a single JSON file with all your data. Keep it in Google Drive, iCloud Drive or email it to yourself.'),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn primary small', onclick: () => AOB.app.exportBackup() }, UI.icon('download'), 'Export all data (.json)'),
        h('label', { class: 'btn small', for: 'import-file', tabindex: '0', role: 'button', onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } } }, UI.icon('upload'), 'Import a backup'), file,
        S.hasSafetyCopy() ? h('button', { class: 'btn small', onclick: async () => { if (await UI.confirm('Undo the last restore or reset?', 'This brings back the data you had just before your last import or reset.', 'Undo')) { if (S.undoRestore()) { UI.toast('Previous data restored.'); AOB.app.render(); } } } }, UI.icon('restart'), 'Undo last restore/reset') : null),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn small', onclick: () => V.exportJournal() }, UI.icon('download'), 'Export journal (.md)'), UI.linkBtn('Print journal', '#/print/journal', 'small', 'print'), UI.linkBtn('Print the 60-day programme', '#/print/programme', 'small', 'print'))), { id: 'set-backup', icon: 'download' }));

    // Storage & privacy
    const health = h('div', { class: 'small' });
    const drawHealth = async () => {
      const kb = Math.round(S.usage() / 1024);
      let est = '';
      try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); est = ' Browser quota for this page: about ' + Math.round((e.quota || 0) / 1048576) + ' MB.'; } } catch (e) { /* ignore */ }
      let persisted = null;
      try { if (navigator.storage && navigator.storage.persisted) persisted = await navigator.storage.persisted(); } catch (e) { /* ignore */ }
      U.replace(health, h('p', null, (S.ok ? 'Saving is working. ' : 'Saving is NOT working in this browser. ') + 'Your data uses about ' + kb + ' KB.' + est + (persisted === null ? '' : persisted ? ' The browser has agreed to keep this data persistently.' : ' Persistent storage is not granted.')),
        navigator.storage && navigator.storage.persist ? h('button', { class: 'btn small', onclick: async () => { try { const ok = await navigator.storage.persist(); UI.toast(ok ? 'The browser will try to keep your data.' : 'The browser declined. Keep exporting backups.'); drawHealth(); } catch (e) { UI.toast('Not supported here.'); } } }, 'Ask the browser to keep my data') : null);
    };
    drawHealth();
    out.append(h('div', { id: 'privacy' }, UI.disc('Storage and privacy', h('div', { class: 'stack-sm' },
      h('p', null, h('b', null, 'Private by design. '), 'The app has no account, no server and no analytics. Your desires, journal and check-ins are stored only in this browser\u2019s local storage on this device. Nothing is sent anywhere. The only network activity happens if you open an external source link.'),
      h('p', null, h('b', null, 'Data can be lost. '), 'Local browser data is deleted if you clear browsing data, use private/incognito mode, uninstall the browser, or open the file in a viewer that doesn\u2019t save data. Different browsers (and different file locations) keep separate data. Export a backup at least weekly.'),
      health,
      h('h4', null, 'iPhone and iPad'),
      h('ul', { class: 'small' },
        h('li', null, 'Opening the HTML file from the Files app usually shows a preview that does not run the app or save data reliably.'),
        h('li', null, 'Most reliable: host the file on a free static site (instructions below), open it in Safari, then Share → Add to Home Screen. A Home Screen app keeps its own storage.'),
        h('li', null, 'Safari may delete website data for sites you haven\u2019t used for about seven days of browsing. Daily use resets that clock, and Home Screen apps are treated separately. Backups protect you either way.'),
        h('li', null, 'You can also use a third-party HTML viewer app from the App Store, but storage behaviour varies; test it with a backup first.')),
      h('h4', null, 'Android, Windows and Mac'),
      h('p', { class: 'small' }, 'Open the file directly in Chrome, Edge, Firefox or Safari (on Mac). Keep opening the same file from the same location in the same browser, because the browser stores data per file location. Hosting it online works everywhere.'),
      h('h4', null, 'Optional: host it for free (about 5 minutes)'),
      h('ol', { class: 'small' },
        h('li', null, 'GitHub Pages: in the repository, go to Settings → Pages, choose “Deploy from a branch”, select your branch and the /docs folder, and save. Your app will be at https://<username>.github.io/<repository>/. The docs folder includes an offline-capable copy (service worker and manifest).'),
        h('li', null, 'Netlify or Cloudflare Pages: drag the docs folder onto the deploy page (a free account may be required).'),
        h('li', null, 'Open the address in Safari or Chrome on your phone and add it to your Home Screen. Data saved on the hosted version is separate from data saved in the local file; move it with Export and Import.')),
      h('p', { class: 'small muted' }, 'Hosting publishes the app itself, not your data. Your entries remain on your device.')), { id: 'set-privacy', open: params[0] === 'privacy', icon: 'info' })));

    // Reset
    out.append(UI.disc('Reset', h('div', null, h('p', { class: 'small' }, 'Erase all data on this device and start again. A safety copy is kept so you can undo once, and you can download a backup first.'),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn danger small', onclick: async () => {
        const dl = h('label', { class: 'row', style: { margin: '8px 0' } }, h('input', { type: 'checkbox', checked: true, id: 'reset-dl' }), h('span', null, 'Download a backup first'));
        if (!(await UI.confirm('Erase everything?', 'This removes your desires, journal, check-ins, reviews and settings from this browser.', 'Erase all data', { danger: true, typeToConfirm: 'RESET', extra: dl }))) return;
        if (dl.querySelector('input').checked) AOB.app.exportBackup();
        S.reset(); UI.toast('All data erased. You can undo this once in Backup and restore.'); location.hash = '#/today'; AOB.app.render();
      } }, UI.icon('trash'), 'Reset all data'))), { id: 'set-reset', icon: 'alert' }));

    out.append(h('section', { class: 'card soft flat' }, h('p', { class: 'small muted', style: { margin: 0 } }, D.meta.appName + ' · version ' + D.meta.version + ' · ' + D.method.name + '. Built from your research brief; all content is original. Not medical or financial advice.')));
    return out;
  };

  function importText(text) {
    const res = S.parseBackup(text);
    if (!res.ok) { UI.toast(res.error); return; }
    const sm = res.summary;
    const body = h('div', null, h('p', null, 'This backup contains:'), h('ul', { class: 'small' },
      h('li', null, 'Name: ' + sm.name + ' · start date ' + U.fmtDate(sm.startDate)), h('li', null, U.plural(sm.days, 'day') + ' with practice, ' + U.plural(sm.journal, 'journal entry', 'journal entries') + ', ' + U.plural(sm.desires, 'desire')),
      h('li', null, U.plural(sm.beliefs, 'belief') + ', ' + U.plural(sm.reviews, 'review') + ', ' + U.plural(sm.meditations, 'meditation session')), sm.exportedAt ? h('li', null, 'Exported ' + U.fmtDateTime(sm.exportedAt)) : null),
      h('p', { class: 'small' }, 'Importing replaces the data currently in this browser. A safety copy of your current data is kept so you can undo once.'),
      h('div', { class: 'btn-row' }, h('button', { class: 'btn primary', onclick: () => { S.restore(res.data); m.close(); AOB.app.applyPrefs(); UI.toast('Backup restored.'); location.hash = '#/today'; AOB.app.render(); } }, 'Replace my data with this backup'), h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Cancel')));
    const m = UI.modal('Restore backup?', body);
  }
  V.importText = importText;
})();
