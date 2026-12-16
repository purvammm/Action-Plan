/* Research and Sources: methodology, evidence classification and a searchable bibliography. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, D = AOB.data;
  const V = AOB.views;
  const GROUPS = { manifestation: 'Manifestation texts & teachers', platforms: 'Platforms, courses & communities', research: 'Peer-reviewed research', support: 'Support services' };

  function sourceCard(s, open) {
    const meta = [s.author, s.year].filter(Boolean).join(' · ');
    return h('div', { id: 'src-' + s.id }, UI.disc(h('span', { class: 'grow' }, h('span', { class: 'small muted', style: { display: 'block', fontWeight: 500 } }, s.type + (meta ? ' · ' + meta : '')), s.title),
      h('div', { class: 'instr' },
        h('div', { class: 'blk' }, h('h5', null, 'Reference'), h('p', null, (s.ref || (s.author + (s.year ? ' (' + s.year + '). ' : '. ') + s.title + '.')), ' ', s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open link') : null)),
        h('div', { class: 'blk' }, h('h5', null, 'Main contribution'), h('p', null, s.contribution)),
        h('div', { class: 'blk' }, h('h5', null, 'Relevant practices'), h('p', null, s.practices)),
        h('div', { class: 'blk struggle' }, h('h5', null, 'Limitations'), h('p', null, s.limits)),
        h('div', { class: 'blk' }, h('h5', null, 'How it was consulted'), h('p', { class: 'small' }, s.access))), { id: 'srcd-' + s.id, open: !!open }));
  }

  V.sources = function (params) {
    const focus = params[0];
    const out = h('div', { class: 'stack' });
    out.append(UI.pageHead('Research and sources', D.sources.length + ' sources: primary texts, platforms, peer-reviewed studies and support services. Links open in a new tab and need an internet connection.'));
    const R = D.researchNotes;
    out.append(h('section', { class: 'card tint' }, h('h2', null, 'Why this method'),
      h('p', null, 'The research pointed to one clear gap: most manifestation programmes teach imagination and belief but not consistency, emotional regulation or action, while the psychological evidence shows that those are exactly what make change last. The method combines both:'),
      h('ul', null,
        h('li', null, h('b', null, 'Arrive: '), 'brief mindfulness and naming emotions (moderate evidence for anxiety and mood).'),
        h('li', null, h('b', null, 'Assume: '), 'Neville Goddard\u2019s short first-person scenes and identity work, made believable (forced affirmations can backfire).'),
        h('li', null, h('b', null, 'Act: '), 'one daily action with mental contrasting and if-then planning (the most reliable follow-through tools).'),
        h('li', null, h('b', null, 'Release: '), 'review, acceptance and sleep protection (suppression, checking and bedtime effort backfire).')),
      h('p', { style: { margin: 0 } }, 'It is deliberately small, repeated for 60 days because habits typically take around two months to become automatic, and it separates practice from outcomes so you can judge both honestly.')));
    out.append(UI.disc('How the research was done', h('ul', null, R.method.map((x) => h('li', null, x))), { id: 'r-method', icon: 'sources' }));
    out.append(UI.disc('Evidence categories used in this app', h('ul', null, R.classification.map((c) => h('li', null, h('b', null, c.label + ': '), c.text))), { id: 'r-class', icon: 'info' }));
    out.append(UI.disc('Practices selected and adapted', h('ul', null, R.selected.map((x) => h('li', null, x))), { id: 'r-sel', icon: 'check' }));
    out.append(UI.disc('Practices excluded and why', h('ul', null, R.excluded.map((x) => h('li', null, x))), { id: 'r-exc', icon: 'close' }));
    out.append(UI.disc('Sources that could not be fully accessed', h('ul', null, R.inaccessible.map((x) => h('li', null, x))), { id: 'r-inacc', icon: 'alert' }));

    const state = { q: '', group: 'all' };
    const search = h('input', { type: 'search', placeholder: 'Search sources', 'aria-label': 'Search sources' });
    const list = h('div', { class: 'stack-sm' });
    const draw = () => {
      const words = U.norm(state.q).split(/\s+/).filter(Boolean);
      const items = D.sources.filter((s) => (state.group === 'all' || s.group === state.group) && (!words.length || U.score([s.title, s.author, s.contribution, s.practices].join(' '), words)));
      U.replace(list, h('p', { class: 'small muted', style: { margin: 0 } }, items.length + ' shown'), ...items.map((s) => sourceCard(s, s.id === focus)));
    };
    search.addEventListener('input', U.debounce(() => { state.q = search.value; draw(); }, 150));
    out.append(h('h2', { class: 'section' }, 'Bibliography'));
    out.append(h('div', { class: 'search-box' }, UI.icon('search'), search));
    out.append(UI.chips([{ value: 'all', label: 'All' }].concat(Object.entries(GROUPS).map(([value, label]) => ({ value, label }))), 'all', (v) => { state.group = v; draw(); }, 'Filter sources'));
    draw(); out.append(list);
    if (focus) setTimeout(() => { const el = document.getElementById('src-' + focus); if (el) el.scrollIntoView({ block: 'start' }); }, 50);
    return out;
  };
})();
