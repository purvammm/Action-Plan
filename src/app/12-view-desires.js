/* My Desired Life: desires, priorities and worked examples. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store;
  const V = AOB.views;
  const st = () => S.state;

  function newDesire(from) {
    const d = { id: U.uid(), area: (from && from.area) || 'career', title: (from && from.title) || '', fields: {}, status: 'active', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    if (from) for (const f of D.desireFields) if (from[f.id]) d.fields[f.id] = from[f.id];
    S.update((s) => {
      s.desires.push(d);
      if (!s.focus.primary) s.focus.primary = d.id;
    });
    return d;
  }
  V.newDesire = newDesire;

  function setPrimary(id) {
    S.update((s) => { s.focus.primary = id; s.focus.secondary = s.focus.secondary.filter((x) => x !== id); });
  }
  function toggleSecondary(id, on) {
    if (on && st().focus.secondary.length >= 2 && !st().focus.secondary.includes(id)) { UI.toast('You can choose up to two secondary goals.'); return false; }
    S.update((s) => { s.focus.secondary = s.focus.secondary.filter((x) => x !== id); if (on && s.focus.primary !== id) s.focus.secondary.push(id); });
    return true;
  }

  function list() {
    const out = h('div', { class: 'stack' });
    out.append(UI.pageHead('My Desired Life', 'Private to this device. Choose one primary desire and up to two secondary goals; the daily practices will refer to them.'));
    out.append(h('div', { class: 'btn-row', style: { marginTop: 0 } },
      h('button', { class: 'btn primary', onclick: () => { const d = newDesire(); location.hash = '#/desires/edit/' + d.id; } }, UI.icon('plus'), 'New desire'),
      UI.linkBtn('Help me prioritise', '#/desires/prioritise', '', 'target'),
      UI.linkBtn('Worked examples', '#/desires/examples', '', 'star'),
      UI.linkBtn('Scene guide', '#/practices/scene', 'ghost')));
    const active = st().desires.filter((d) => d.status !== 'archived');
    const archived = st().desires.filter((d) => d.status === 'archived');
    if (!active.length) out.append(h('section', { class: 'card soft' }, h('h3', null, 'No desires yet'), h('p', null, 'Start with one. You can use a worked example as a template, or begin with only a title and a feeling.'), h('p', { class: 'small muted', style: { margin: 0 } }, 'Not sure which area to focus on? Use “Help me prioritise”. Confidence and emotional stability are often good first choices because they make other areas easier.')));
    for (const d of active) out.append(desireCard(d));
    if (archived.length) out.append(UI.disc('Archived (' + archived.length + ')', h('div', { class: 'stack-sm' }, archived.map((d) => desireCard(d))), { id: 'des-arch' }));
    out.append(h('section', { class: 'card soft flat' }, h('h3', null, 'About relationships and other people'), h('p', { class: 'small', style: { margin: 0 } }, 'Desires should be about your own life and growth. When a desire involves another person, focus on how you relate and on the kind of relationship you want, and always respect their free choice. The app does not include techniques for controlling a specific person.')));
    return out;
  }
  function desireCard(d) {
    const isPrimary = st().focus.primary === d.id;
    const isSec = st().focus.secondary.includes(d.id);
    const area = D.areas.find((a) => a.id === d.area);
    const filled = D.desireFields.filter((f) => d.fields[f.id] && String(d.fields[f.id]).trim()).length;
    const primaryRadio = h('input', { type: 'radio', name: 'primary-desire', checked: isPrimary, id: 'pr-' + d.id, disabled: d.status === 'archived' });
    primaryRadio.addEventListener('change', () => { setPrimary(d.id); AOB.app.render(); UI.toast('Primary desire updated.'); });
    const secBox = h('input', { type: 'checkbox', checked: isSec, id: 'sec-' + d.id, disabled: isPrimary || d.status === 'archived' });
    secBox.addEventListener('change', () => { if (!toggleSecondary(d.id, secBox.checked)) secBox.checked = false; else AOB.app.render(); });
    return h('section', { class: 'card' + (isPrimary ? ' tint' : '') },
      h('div', { class: 'row between' }, h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, (area ? area.name : 'Desire') + (isPrimary ? ' · Primary' : isSec ? ' · Secondary' : '')), h('h3', { style: { margin: 0 } }, d.title || d.fields.what || 'Untitled desire')),
        UI.pill(filled + '/' + D.desireFields.length + ' fields', filled > 10 ? 'sage' : '')),
      d.fields.feeling ? h('p', { class: 'small muted', style: { margin: '6px 0 0' } }, 'Feeling: ' + d.fields.feeling) : null,
      d.status !== 'archived' ? h('div', { class: 'row', style: { marginTop: '10px' } },
        h('label', { class: 'row', for: 'pr-' + d.id }, primaryRadio, h('span', null, 'Primary')),
        h('label', { class: 'row', for: 'sec-' + d.id }, secBox, h('span', null, 'Secondary'))) : null,
      h('div', { class: 'btn-row' },
        UI.linkBtn('Open and edit', '#/desires/edit/' + d.id, 'small primary', 'edit'),
        h('button', { class: 'btn small', onclick: () => { S.update((s) => { const x = s.desires.find((y) => y.id === d.id); x.status = x.status === 'archived' ? 'active' : 'archived'; if (x.status === 'archived') { if (s.focus.primary === x.id) s.focus.primary = null; s.focus.secondary = s.focus.secondary.filter((y) => y !== x.id); } }); AOB.app.render(); } }, UI.icon('archive'), d.status === 'archived' ? 'Restore' : 'Archive'),
        h('button', { class: 'btn small danger', onclick: async () => { if (await UI.confirm('Delete this desire?', 'This permanently removes “' + (d.title || 'this desire') + '” and its notes from this device. Archiving keeps it instead.', 'Delete', { danger: true })) { S.update((s) => { s.desires = s.desires.filter((x) => x.id !== d.id); if (s.focus.primary === d.id) s.focus.primary = null; s.focus.secondary = s.focus.secondary.filter((x) => x !== d.id); }); AOB.app.render(); UI.toast('Desire deleted.'); } } }, UI.icon('trash'), 'Delete')));
  }

  function editor(id) {
    const d = st().desires.find((x) => x.id === id);
    if (!d) return h('div', null, UI.pageHead('Desire not found'), UI.linkBtn('Back to My Desires', '#/desires', ''));
    const save = (fn) => S.update((s) => { const x = s.desires.find((y) => y.id === id); fn(x); x.updatedAt = new Date().toISOString(); });
    const areaSel = h('select', null, D.areas.map((a) => h('option', { value: a.id, selected: a.id === d.area }, a.name)));
    areaSel.addEventListener('change', () => save((x) => { x.area = areaSel.value; }));
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('All desires', '#/desires', 'small ghost', 'back')));
    out.append(UI.pageHead('Describe your desire', 'Short answers are fine. Everything saves automatically and stays on this device.'));
    out.append(h('section', { class: 'card' },
      UI.field('Title', UI.input(d.title, (v) => save((x) => { x.title = v; }), { placeholder: 'e.g. A better backend role', maxlength: 120 })),
      UI.field('Life area', areaSel),
      D.desireFields.map((f) => {
        const ctl = f.rows > 1 ? UI.textarea(d.fields[f.id] || '', (v) => save((x) => { x.fields[f.id] = v; }), { rows: f.rows }) : UI.input(d.fields[f.id] || '', (v) => save((x) => { x.fields[f.id] = v; }));
        const extra = f.id === 'scene' ? h('a', { href: '#/practices/scene', class: 'small' }, 'How to build a scene') : f.id === 'affirmation' ? h('a', { href: '#/self/affirmations', class: 'small' }, 'Build a believable affirmation') : f.id === 'limitBeliefs' ? h('a', { href: '#/self/beliefs', class: 'small' }, 'Reframe a belief') : null;
        return h('div', null, UI.field(f.label, ctl, f.hint), extra ? h('div', { style: { marginTop: '-8px', marginBottom: '12px' } }, extra) : null);
      })
    ));
    if (d.area === 'relationships') out.append(h('section', { class: 'card soft flat' }, h('p', { class: 'small', style: { margin: 0 } }, 'For relationship desires, describe the relationship and the person you want to be in it. Imagine your own experience, and leave other people free to choose.')));
    out.append(h('div', { class: 'btn-row' }, UI.linkBtn('Done', '#/desires', 'primary'), st().focus.primary !== id ? h('button', { class: 'btn', onclick: () => { setPrimary(id); UI.toast('Set as primary desire.'); AOB.app.render(); } }, 'Make this my primary desire') : UI.pill('This is your primary desire', 'accent')));
    return out;
  }

  function prioritise() {
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('My Desires', '#/desires', 'small ghost', 'back')));
    out.append(UI.pageHead('Help me prioritise', 'Rate each life area from 1 to 5. The score is transparent: importance × (6 − satisfaction) + control + leverage. It suggests; you decide.'));
    const vals = st().priorities;
    const results = h('section', { class: 'card tint', 'aria-live': 'polite' });
    const renderResults = () => {
      const scored = D.areas.map((a) => ({ a, s: P.priorityScore(vals[a.id]) })).filter((x) => x.s !== null).sort((x, y) => y.s - x.s);
      U.replace(results, h('h3', null, 'Suggestion'));
      if (!scored.length) { results.append(h('p', { class: 'small', style: { margin: 0 } }, 'Rate at least one area to see a suggestion.')); return; }
      results.append(h('ol', null, scored.slice(0, 5).map((x, i) => h('li', null, h('b', null, x.a.name), ' — score ' + x.s + ' of 35' + (i === 0 ? ' (suggested primary)' : i < 3 ? ' (possible secondary)' : '')))));
      results.append(h('p', { class: 'small', style: { margin: 0 } }, 'If confidence or emotional stability is near the top, consider it as the primary: progress there tends to help other areas. Choose a primary desire that is within your control in the next 60 days.'));
    };
    const card = h('section', { class: 'card' });
    for (const a of D.areas) {
      const v = vals[a.id] || {};
      const set = (k, x) => { S.update((s) => { s.priorities[a.id] = Object.assign({}, s.priorities[a.id] || {}, { [k]: x }); }); renderResults(); };
      card.append(UI.disc(h('span', { class: 'grow' }, a.name, h('span', { class: 'small muted', style: { display: 'block', fontWeight: 400 } }, a.hint)), h('div', { class: 'stack-sm' },
        h('div', { class: 'field-label' }, 'How important is improving this to me?'), UI.scale(1, 5, v.importance ?? null, (x) => set('importance', x), a.name + ' importance', ['Not important', 'Essential']),
        h('div', { class: 'field-label' }, 'How satisfied am I with it today?'), UI.scale(1, 5, v.satisfaction ?? null, (x) => set('satisfaction', x), a.name + ' satisfaction', ['Very unsatisfied', 'Very satisfied']),
        h('div', { class: 'field-label' }, 'How much is within my control in the next 60 days?'), UI.scale(1, 5, v.control ?? null, (x) => set('control', x), a.name + ' control', ['Very little', 'A lot']),
        h('div', { class: 'field-label' }, 'Would progress here help other areas?'), UI.scale(1, 5, v.leverage ?? null, (x) => set('leverage', x), a.name + ' leverage', ['Not really', 'Very much'])
      ), { id: 'prio-' + a.id }));
    }
    out.append(card); renderResults(); out.append(results);
    out.append(h('div', { class: 'btn-row' },
      h('button', { class: 'btn', onclick: () => { S.update((s) => { s.prioritiesHistory.push({ date: U.todayKey(), day: P.today().day, values: JSON.parse(JSON.stringify(s.priorities)) }); }); UI.toast('Snapshot saved for later comparison.'); AOB.app.render(); } }, 'Save a snapshot for comparison'),
      UI.linkBtn('Create a desire', '#/desires', 'primary')));
    const hist = st().prioritiesHistory;
    if (hist.length) {
      const first = hist[0], last = hist[hist.length - 1];
      out.append(h('section', { class: 'card soft' }, h('h3', null, 'Satisfaction over time'), h('p', { class: 'small muted' }, 'First snapshot ' + U.fmtDate(first.date) + (hist.length > 1 ? ', latest ' + U.fmtDate(last.date) : '') + '.'),
        h('div', { class: 'table-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Area'), h('th', null, 'First'), h('th', null, 'Latest'))), h('tbody', null, D.areas.map((a) => h('tr', null, h('td', null, a.name), h('td', null, (first.values[a.id] && first.values[a.id].satisfaction) || '–'), h('td', null, (last.values[a.id] && last.values[a.id].satisfaction) || '–'))))))));
    }
    return out;
  }

  function examples() {
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('My Desires', '#/desires', 'small ghost', 'back')));
    out.append(UI.pageHead('Worked examples', 'Realistic, complete examples. Use one as a template and change it to fit your life.'));
    for (const ex of D.desireExamples) {
      out.append(UI.disc(h('span', null, ex.title), h('div', null,
        h('dl', { class: 'kv' }, D.desireFields.map((f) => ex[f.id] ? [h('dt', { class: 'small muted', style: { fontWeight: 650, marginTop: '8px' } }, f.label), h('dd', { style: { margin: 0 } }, ex[f.id])] : null)),
        h('div', { class: 'btn-row' }, h('button', { class: 'btn primary small', onclick: () => { const d = newDesire(ex); UI.toast('Template copied. Edit it to make it yours.'); location.hash = '#/desires/edit/' + d.id; } }, 'Use as a template'))), { id: 'ex-' + ex.id }));
    }
    return out;
  }

  V.desires = function (params) {
    const [sub, id] = params;
    if (sub === 'edit' && id) return editor(id);
    if (sub === 'new') { const d = newDesire(); location.replace('#/desires/edit/' + d.id); return h('div'); }
    if (sub === 'prioritise') return prioritise();
    if (sub === 'examples') return examples();
    return list();
  };
})();
