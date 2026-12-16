/* Daily Practices: the method, the foundation practices, the scene guide and the technique comparison matrix. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data;
  const V = AOB.views;

  V.clsLabel = { core: 'Core daily practice', recommended: 'Recommended optional', situational: 'Situational', experimental: 'Experimental / spiritual', low: 'Low priority', caution: 'Use with caution' };
  V.groupLabel = { mental: 'Mental & imagination', writing: 'Writing & affirmation', emotional: 'Emotional & meditation', action: 'Action-oriented' };
  V.evLabel = { spiritual: 'Spiritual / philosophical', research: 'Supported by research', limited: 'Promising, limited evidence', anecdotal: 'Anecdotal', unsupported: 'Unsupported or misleading' };

  function overview() {
    const out = h('div', { class: 'stack' });
    out.append(UI.pageHead('Daily Practices', 'One stable method for 60 days. Everything below is already built into your daily routine; this page is the reference.'));
    out.append(h('section', { class: 'card tint' }, h('div', { class: 'eyebrow' }, 'The method'), h('h2', null, D.method.name), h('p', null, D.method.summary),
      h('div', { class: 'grid two' }, D.method.anchors.map((a) => h('div', { class: 'card flat' }, h('h3', null, a.name), h('p', { style: { margin: '0 0 6px' } }, a.line), h('p', { class: 'small muted', style: { margin: 0 } }, a.evidence))))));
    out.append(UI.disc('Ten principles of this programme', h('ol', null, D.method.principles.map((p) => h('li', null, h('b', null, p.title + '. '), p.text))), { id: 'pr-principles', icon: 'star' }));
    out.append(h('div', { class: 'btn-row' }, UI.linkBtn('Technique comparison matrix', '#/practices/matrix', 'primary', 'practices'), UI.linkBtn('How to build a scene', '#/practices/scene', '', 'sparkle')));

    out.append(h('h2', { class: 'section' }, 'Foundation practices'));
    const order = ['checkin', 'gratitude-intention', 'identity-line', 'choose-action', 'meditation', 'if-then', 'identity-journal', 'midday', 'opportunity', 'do-action', 'evening-review', 'emotional-processing', 'revision', 'gratitude-evening', 'tomorrow', 'release', 'bedtime'];
    for (const id of order) { const p = D.practices[id]; out.append(UI.disc(h('span', { class: 'grow' }, p.name, h('span', { class: 'small muted', style: { display: 'block', fontWeight: 400 } }, 'Anchor: ' + p.anchor)), h('div', null, UI.instructions(p), evidenceNote(p)), { id: 'fp-' + id })); }

    out.append(h('h2', { class: 'section' }, 'Daytime micro-practices'));
    out.append(h('p', { class: 'muted' }, 'Short and discreet. One a day is enough; you are not meant to monitor your thoughts all day.'));
    for (const [id, m] of Object.entries(D.micro)) out.append(UI.disc(m.name, h('div', null, UI.instructions(m), h('div', { class: 'item-tools' }, h('button', { class: 'btn small', onclick: () => V.openPlayer({ title: m.name, minutes: 1 }) }, UI.icon('timer'), '1-minute timer'))), { id: 'mp-' + id }));

    out.append(h('h2', { class: 'section' }, 'Bedtime practices'));
    out.append(h('p', { class: 'muted' }, 'All restful. Sleep matters more than any technique.'));
    for (const [id, b] of Object.entries(D.bedtime)) out.append(UI.disc(b.name, UI.instructions(b), { id: 'bt-' + id }));
    return out;
  }
  function evidenceNote(p) {
    const map = { research: 'Mainly supported by psychological research.', mixed: 'Combines a spiritual teaching with research-supported elements.', spiritual: 'A spiritual practice; research says little about its claimed effects.' };
    const src = (p.sources || []).map((id) => D.sources.find((s) => s.id === id)).filter(Boolean);
    return h('p', { class: 'small muted', style: { marginTop: '10px' } }, h('b', null, 'Evidence: '), map[p.evidence] || '', src.length ? [' Sources: ', src.map((s, i) => [i ? '; ' : '', h('a', { href: '#/sources/' + s.id }, s.author.split(',')[0] + (s.year ? ' (' + s.year + ')' : ''))])] : null);
  }

  function sceneGuide() {
    const g = D.sceneGuide;
    const style = AOB.store.state.profile.imagery;
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('Daily Practices', '#/practices', 'small ghost', 'back')));
    out.append(UI.pageHead(g.title, 'Use this when you write the scene in My Desires (Day 16) or whenever a scene starts to feel stale.'));
    out.append(h('section', { class: 'card' }, h('ol', null, g.steps.map((s) => h('li', { style: { marginBottom: '8px' } }, h('b', null, s.t + '. '), s.d)))));
    out.append(h('section', { class: 'card sage' }, h('h3', null, 'Worked example'), h('p', { style: { margin: 0 } }, g.example)));
    out.append(h('section', { class: 'card' }, h('h3', null, 'If you don\u2019t think in pictures'), h('p', { class: 'small muted' }, style ? 'Your saved imagery style: ' + style + '.' : 'Set your imagery style in Settings (or on Day 15).'),
      h('ul', null, Object.entries(g.styles).map(([k, v]) => h('li', { style: k === style ? { fontWeight: 650 } : null }, h('b', null, k[0].toUpperCase() + k.slice(1) + ': '), v)))));
    out.append(h('section', { class: 'card soft' }, h('h3', null, 'If you struggle'), h('p', { style: { margin: 0 } }, g.ifStruggle)));
    out.append(h('section', { class: 'card tint' }, h('h3', null, 'Your current scene'), h('p', { class: 'serif', style: { fontSize: '1.06rem' } }, P.t('{{scene}}')), h('div', { class: 'btn-row' }, UI.linkBtn('Edit in My Desires', '#/desires', 'small primary'), h('button', { class: 'btn small', onclick: () => V.openPlayer({ scriptId: 'manifestation-15', minutes: 10 }) }, UI.icon('play'), 'Practise with the guided visualisation'))));
    return out;
  }

  function matrix() {
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('Daily Practices', '#/practices', 'small ghost', 'back')));
    out.append(UI.pageHead('Technique comparison matrix', D.techniques.length + ' techniques researched individually, each with a 15-question profile. Tap a name to open it.'));
    const state = { q: '', group: 'all', cls: 'all' };
    const search = h('input', { type: 'search', placeholder: 'Search techniques', 'aria-label': 'Search techniques' });
    const tableWrap = h('div');
    const draw = () => {
      const words = U.norm(state.q).split(/\s+/).filter(Boolean);
      const rows = D.techniques.filter((t) => (state.group === 'all' || t.group === state.group) && (state.cls === 'all' || t.cls === state.cls) && (!words.length || U.score([t.name, t.what, t.origin].join(' '), words)));
      U.replace(tableWrap, h('p', { class: 'small muted' }, rows.length + ' shown'), h('div', { class: 'table-wrap' }, h('table', null,
        h('thead', null, h('tr', null, ['Technique', 'Classification', 'Evidence', 'Time', 'Best moment', 'In my routine?'].map((x) => h('th', { scope: 'col' }, x)))),
        h('tbody', null, rows.map((t) => h('tr', null,
          h('td', null, h('a', { href: '#/practices/t/' + t.id, style: { fontWeight: 650 } }, t.name), h('div', { class: 'small muted' }, V.groupLabel[t.group])),
          h('td', null, h('span', { class: 'pill cls-' + t.cls }, V.clsLabel[t.cls])),
          h('td', { class: 'small' }, Object.keys(t.ev || {}).map((k) => V.evLabel[k]).join(' · ')),
          h('td', { class: 'small' }, t.time),
          h('td', { class: 'small' }, t.moment),
          h('td', { class: 'small' }, t.include)))))));
    };
    search.addEventListener('input', U.debounce(() => { state.q = search.value; draw(); }, 150));
    out.append(h('div', { class: 'search-box' }, UI.icon('search'), search));
    out.append(h('div', { class: 'field-label' }, 'Group'), UI.chips([{ value: 'all', label: 'All' }].concat(Object.entries(V.groupLabel).map(([value, label]) => ({ value, label }))), 'all', (v) => { state.group = v; draw(); }, 'Filter by group'));
    out.append(h('div', { class: 'field-label' }, 'Classification'), UI.chips([{ value: 'all', label: 'All' }].concat(Object.entries(V.clsLabel).map(([value, label]) => ({ value, label }))), 'all', (v) => { state.cls = v; draw(); }, 'Filter by classification'));
    draw(); out.append(tableWrap);
    out.append(h('section', { class: 'card soft' }, h('h3', null, 'How to read the evidence labels'), h('ul', { class: 'small' }, D.researchNotes.classification.map((c) => h('li', null, h('b', null, c.label + ': '), c.text)))));
    return out;
  }

  const QUESTIONS = [
    ['what', '1. What exactly is it?'], ['origin', '2. Where does it originate?'], ['purpose', '3. What is its intended purpose?'], ['traditional', '4. How is it traditionally performed?'],
    ['mechanism', '5. What psychological mechanisms might explain its usefulness?'], ['support', '6. What evidence supports it?'], ['limits', '7. What are its limitations?'], ['mistakes', '8. What are the common mistakes?'],
    ['when', '9. When should I practise it?'], ['howLong', '10. How long should I practise it?'], ['frequency', '11. How frequently?'], ['example', '12. A realistic everyday example'],
    ['helping', '13. How can I tell whether it is helping?'], ['modify', '14. When should I modify or stop it?'], ['include', '15. Is it in my daily routine?']
  ];
  function technique(id) {
    const t = D.techniques.find((x) => x.id === id);
    if (!t) return h('div', null, UI.pageHead('Technique not found'), UI.linkBtn('Back to the matrix', '#/practices/matrix', ''));
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('Comparison matrix', '#/practices/matrix', 'small ghost', 'back')));
    out.append(UI.pageHead(t.name, null, h('div', { class: 'row' }, h('span', { class: 'pill cls-' + t.cls }, V.clsLabel[t.cls]), UI.pill(V.groupLabel[t.group]), UI.pill(t.time))));
    out.append(h('section', { class: 'card' }, h('h3', null, 'Evidence at a glance'), h('div', { class: 'ev' }, Object.entries(t.ev || {}).map(([k, v]) => h('div', { class: k }, h('b', null, V.evLabel[k]), v)))));
    out.append(h('section', { class: 'card' }, QUESTIONS.map(([k, q]) => t[k] ? h('div', { style: { marginBottom: '12px' } }, h('h4', { style: { margin: '0 0 2px' } }, q), h('p', { style: { margin: 0 } }, P.t(t[k]))) : null)));
    const src = (t.sources || []).map((sid) => D.sources.find((s) => s.id === sid)).filter(Boolean);
    if (src.length) out.append(h('section', { class: 'card soft' }, h('h3', null, 'Sources'), h('ul', null, src.map((s) => h('li', null, h('a', { href: '#/sources/' + s.id }, s.author + (s.year ? ' (' + s.year + ')' : '') + '. ' + s.title))))));
    return out;
  }

  V.practices = function (params) {
    const [sub, id] = params;
    if (sub === 'scene') return sceneGuide();
    if (sub === 'matrix') return matrix();
    if (sub === 't' && id) return technique(id);
    return overview();
  };
})();
