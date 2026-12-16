/* I Need Help Right Now: supportive, specific responses for difficult moments. */
(function () {
  'use strict';
  const U = AOB.util, h = U.h, UI = AOB.ui, P = AOB.prog, D = AOB.data, S = AOB.store;
  const V = AOB.views;

  function crisisCard(compact) {
    const c = D.crisis;
    return h('section', { class: 'card danger', 'aria-labelledby': 'crisis-h' },
      h('h2', { id: 'crisis-h', style: { fontSize: '1.1rem' } }, c.title), compact ? null : h('p', { class: 'small' }, c.text),
      h('div', null, c.lines.map((l) => h('div', { class: 'crisis-line' }, h('span', { class: 'small' }, l.name), h('a', { href: 'tel:' + l.tel, 'aria-label': 'Call ' + l.name + ' ' + l.number }, UI.icon('phone'), ' ', l.number)))),
      compact ? null : h('p', { class: 'small muted', style: { margin: '8px 0 0' } }, c.note));
  }
  V.crisisCard = crisisCard;

  function home() {
    const out = h('div', { class: 'stack' });
    out.append(UI.pageHead('I need help right now', 'Choose what is closest to how you feel. Each response is short and practical, and none of them asks you to pretend everything is fine.'));
    out.append(h('div', { class: 'help-grid' }, D.help.map((x) => h('button', { type: 'button', onclick: () => { location.hash = '#/help/' + x.id; } }, UI.icon('arrow'), x.title))));
    out.append(crisisCard());
    return out;
  }

  function grounding60(steps) {
    let t = 60, timer = null;
    const time = h('span', { class: 'pill accent', 'aria-live': 'off' }, '1:00');
    const btn = h('button', { class: 'btn small primary' }, UI.icon('play'), 'Start 60 seconds');
    btn.addEventListener('click', () => {
      if (timer) { clearInterval(timer); timer = null; U.replace(btn, UI.icon('play'), 'Resume'); return; }
      AOB.audio.unlock();
      U.replace(btn, UI.icon('pause'), 'Pause');
      timer = setInterval(() => { t--; time.textContent = U.fmtClock(t); if (t <= 0) { clearInterval(timer); timer = null; AOB.audio.bell(0.7); U.replace(btn, UI.icon('check'), 'Done'); btn.disabled = true; UI.toast('Sixty seconds. Notice how you feel now.'); } }, 1000);
    });
    return h('div', null, h('ol', null, steps.map((s) => h('li', null, s))), h('div', { class: 'row' }, btn, time));
  }

  function detail(id) {
    const x = D.help.find((y) => y.id === id);
    if (!x) return home();
    const out = h('div', { class: 'stack' });
    out.append(h('div', { class: 'row no-print' }, UI.linkBtn('All situations', '#/help', 'small ghost', 'back')));
    out.append(UI.pageHead(x.title));
    out.append(h('section', { class: 'card' }, h('div', { class: 'eyebrow' }, '1 · What may be happening'), h('p', { style: { margin: 0 } }, x.happening)));
    out.append(h('section', { class: 'card sage' }, h('div', { class: 'eyebrow' }, '2 · Reassurance'), h('p', { class: 'serif', style: { fontSize: '1.08rem', margin: 0 } }, x.reassurance)));
    out.append(h('section', { class: 'card tint' }, h('div', { class: 'eyebrow' }, '3 · A 60-second grounding'), grounding60(x.ground)));
    out.append(h('section', { class: 'card' }, h('div', { class: 'eyebrow' }, '4 · A 3–5 minute exercise'), h('h3', null, x.exercise.title), h('ol', null, x.exercise.steps.map((s) => h('li', null, P.t(s)))),
      x.meditation ? h('div', { class: 'btn-row' }, h('button', { class: 'btn small', onclick: () => V.openPlayer({ scriptId: x.meditation, minutes: Math.min(5, (D.meditations.find((m) => m.id === x.meditation) || {}).minutes || 5) }) }, UI.icon('play'), 'Guided version: ' + (D.meditations.find((m) => m.id === x.meditation) || {}).title)) : null));
    out.append(h('section', { class: 'card' }, h('div', { class: 'eyebrow' }, '5 · A journal question'), h('p', { class: 'serif', style: { fontSize: '1.05rem' } }, x.journal), h('div', { class: 'btn-row' }, h('button', { class: 'btn small primary', onclick: () => V.openComposer({ section: 'emotional', prompt: x.journal }) }, UI.icon('edit'), 'Write it down'))));
    out.append(h('section', { class: 'card gold' }, h('div', { class: 'eyebrow' }, '6 · One next action'), h('p', { style: { margin: 0, fontWeight: 600 } }, x.next),
      /Minimum/.test(x.next) || ['too-busy', 'missed-days', 'lost-motivation'].includes(x.id) ? h('div', { class: 'btn-row' }, h('button', { class: 'btn small', onclick: () => { const t = P.today(); if (t.exact) { S.update((s) => { const r = s.days[t.day] || (s.days[t.day] = { checks: {} }); r.mode = 'min'; }); UI.toast('Today is now a Minimum day.'); location.hash = '#/today'; } else UI.toast('The programme isn\u2019t running today.'); } }, 'Switch today to Minimum')) : null,
      x.id === 'exhausted' ? h('div', { class: 'btn-row' }, h('button', { class: 'btn small', onclick: () => { const t = P.today(); if (t.exact) { S.update((s) => { const r = s.days[t.day] || (s.days[t.day] = { checks: {} }); r.rest = true; }); UI.toast('Today is an intentional rest day.'); } } }, 'Make today a rest day')) : null));
    out.append(h('section', { class: 'card soft' }, h('div', { class: 'eyebrow' }, '7 · What to avoid right now'), h('p', { style: { margin: 0 } }, x.avoid)));
    if (x.seek) out.append(h('section', { class: 'card danger' }, h('p', { style: { margin: 0 } }, x.seek)));
    out.append(crisisCard(true));
    return out;
  }

  V.help = function (params) { return params[0] ? detail(params[0]) : home(); };
})();
