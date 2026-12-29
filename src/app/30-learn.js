// Learn: modules, module page, lesson page (the 12-part anatomy), lab page,
// review and checkpoint pages. Also the in-browser zip writer for lab files.

const Zip = (() => {
  const table = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const enc = new TextEncoder();
  function bytesOf(f) {
    if (f.t != null) return enc.encode(f.t);
    const bin = atob(f.b);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  // files: [{ p: 'path/in/zip', t: text | b: base64, x: 1 if executable }] -> Blob (stored, no compression)
  function make(files, root = '') {
    const chunks = [];
    const central = [];
    let offset = 0;
    const dosTime = (12 << 11) | (0 << 5);
    const dosDate = ((2026 - 1980) << 9) | (12 << 5) | 23;
    for (const f of files) {
      const name = enc.encode((root ? root + '/' : '') + f.p);
      const data = bytesOf(f);
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true); // UTF-8 names
      lh.setUint16(8, 0, true);
      lh.setUint16(10, dosTime, true);
      lh.setUint16(12, dosDate, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true);
      lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true);
      lh.setUint16(28, 0, true);
      chunks.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, (3 << 8) | 20, true); // made by UNIX
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, dosTime, true);
      ch.setUint16(14, dosDate, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true);
      ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true);
      ch.setUint16(30, 0, true);
      ch.setUint16(32, 0, true);
      ch.setUint16(34, 0, true);
      ch.setUint16(36, 0, true);
      ch.setUint32(38, ((f.x ? 0o100755 : 0o100644) << 16) >>> 0, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const cdSize = central.reduce((a, c) => a + c.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }
  return { make, crc32 };
})();

function filesPanel(files, folder, title = 'Starter files') {
  if (!files || !files.length) return null;
  const name = folder.split('/').pop();
  const list = h('ul', { class: 'list-plain', style: 'columns:2 260px;font-family:var(--mono);font-size:.82rem' });
  for (const f of files.slice(0, 400)) {
    list.append(h('li', { style: 'margin:2px 0;break-inside:avoid' }, h('button', { type: 'button', class: 'btn btn-ghost btn-sm', style: 'font-family:inherit;font-size:inherit;min-height:26px;padding:0 6px', text: f.p, 'aria-label': `Download ${f.p}`, on: { click: () => U.download(f.p.split('/').pop(), 'application/octet-stream', f.t != null ? f.t : Uint8Array.from(atob(f.b), (c) => c.charCodeAt(0))) } })));
  }
  return h('section', { class: 'card', 'aria-label': title }, h('div', { class: 'spread' }, h('h3', { style: 'margin:0', text: title }), h('button', { type: 'button', class: 'btn btn-primary', on: { click: () => U.download(`${name}.zip`, 'application/zip', Zip.make(files, name)) } }, UI.icon('download'), `Download ${name}.zip`)), h('p', { class: 'small muted', text: `${files.length} files. The same files are in the repository under ${folder}/ (the reference solution is in the repository only).` }), UI.acc('Download single files', list));
}

// Section numbers are not shown: the lesson header is part 1 of the anatomy,
// so numbering the sections from 2 confused readers.
function sectionEl(id, num, title, ...content) {
  return h('section', { class: 'section', id, 'data-section': id, 'aria-labelledby': `${id}-h` }, h('h2', { class: 'section-title', id: `${id}-h` }, h('span', { html: U.inline(title) })), ...content);
}

function terminalBlock(cmd, output, label) {
  const lines = [];
  // displayCmd separates several commands with "\n$ "; strip a leading prompt so it is not shown twice
  if (cmd) for (const c of String(cmd).split('\n').map((x) => x.replace(/^\$\s+/, ''))) lines.push(`<span class="t-line t-cmd"><span class="t-prompt" aria-hidden="true">$</span> <span class="t-c">${U.esc(c)}</span></span>`);
  for (const l of String(output || '').split('\n')) lines.push(`<span class="t-line t-out">${U.esc(l)}</span>`);
  return h('div', { class: 'terminal', html: `<div class="code-head"><span class="code-title">${U.esc(label || 'Terminal')}</span><button type="button" class="copy-btn" data-copy aria-label="Copy command">Copy</button></div><pre tabindex="0"><code>${lines.join('\n')}</code></pre>` });
}
function codeFile(f) {
  return h('div', { class: 'code', 'data-lang': f.lang, 'data-hl': f.hl || '', html: `<div class="code-head"><span class="code-title">${U.esc(f.name)}</span><button type="button" class="copy-btn" data-copy aria-label="Copy ${U.esc(f.name)}">Copy</button></div><pre tabindex="0"><code class="lang-${U.esc(f.lang)}">${U.esc(f.code)}</code></pre>` });
}
function exampleTab(t) {
  const box = h('div');
  if (t.legacy) box.append(h('p', null, UI.badge('Legacy, for migration', 'legacy')));
  const files = t.files || [];
  if (files.length > 1) box.append(UI.tabs(files.map((f) => ({ label: f.name, panel: () => codeFile(f) })), { cls: 'subtabs', label: 'Files' }));
  else if (files[0]) box.append(codeFile(files[0]));
  if (t.illustrative) {
    box.append(h('div', { class: 'example-meta' }, UI.badge('Illustrative (not run)', 'illus'), h('span', { text: t.why ? U.plainInline(t.why) : '' })));
    if (t.output || t.cmd) box.append(terminalBlock(t.cmd, t.output || '', 'Expected output (not recorded here)'));
  } else if (t.output != null) {
    box.append(h('div', { class: 'example-meta' }, UI.badge('Real output', 'real'), h('span', { text: `Recorded ${U.fmtDate(t.recordedAt)} · ${t.env || ''}` })));
    box.append(terminalBlock(t.cmd, t.output, 'Output'));
  }
  return box;
}

// ---------------- Learn index ----------------
Router.route('#/learn', (p, main) => {
  Layout.setCrumbs([{ label: 'Learn' }]);
  const D = Data.get();
  const page = h('div', { class: 'page wide' }, UI.pageHead('Learn', 'Modules and lessons', `${D.totals.lessons} lessons, ${D.totals.labs} labs, reviews and checkpoints in ${D.modules.length} modules. Nothing is locked: open any lesson at any time.`));
  for (const ph of D.course.phases || []) {
    const mods = D.modules.filter((m) => m.phase === ph.n);
    if (!mods.length) continue;
    page.append(
      h('section', { class: 'section' }, h('h2', { html: `Phase ${ph.n} · ${U.inline(ph.title)} <span class="small muted">sessions ${ph.sessions}</span>` }), h('p', { class: 'small muted', text: `${ph.focus}. Checkpoint: ${ph.checkpoint}.` }), h('div', { class: 'grid grid-2' }, mods.map((m) => {
        const mp = Plan.moduleProgress(m.id);
        return h('a', { class: 'card card-link', href: `#/learn/${m.id}` }, h('div', { class: 'spread' }, h('span', { class: 'eyebrow', text: `Module ${m.num}` }), UI.ring(mp.pct, { size: 44, stroke: 5, label: `Module ${m.num}` })), h('h3', { style: 'margin:.2em 0 .4em', html: U.inline(m.title) }), h('p', { class: 'small muted', style: 'margin:0', text: `${m.lessons.length} lessons · ${(m.labs || []).length} ${(m.labs || []).length === 1 ? 'lab' : 'labs'} · ${m.closing ? Data.typeLabel(m.closing.type).toLowerCase() : ''} · ${mp.done}/${mp.total} sessions done` }));
      }))),
    );
  }
  main.append(page);
});

// ---------------- Module page ----------------
Router.route('#/learn/:m', ({ m: mid }, main) => {
  const m = Data.module(mid);
  if (!m) return Router.go('#/notfound');
  Layout.setCrumbs([{ label: 'Learn', href: '#/learn' }, { label: `Module ${m.num}` }]);
  const mp = Plan.moduleProgress(m.id);
  const page = h('div', { class: 'page' });
  page.append(UI.pageHead(`Module ${m.num} · Phase ${m.phase}`, m.title, '', h('div', { class: 'meta-row' }, UI.progress(mp.pct, `${mp.done} of ${mp.total} sessions done`))));
  page.append(h('div', { class: 'prose', html: m.intro }));
  page.append(h('section', { class: 'card accent', 'aria-labelledby': 'obj-h' }, h('h2', { id: 'obj-h', style: 'margin-top:0', text: 'By the end of this module you can' }), h('ul', null, (m.objectives || []).map((o) => U.il(o, 'li')))));
  const rows = h('ol', { class: 'list-plain list-rows' });
  for (const s of Data.sessionsOf(m.id)) {
    const st = Plan.status(s.id);
    const extra = s.type === 'lesson' ? Data.lesson(s.ref)?.lesson.label : s.type === 'lab' ? 'Lab' : Data.typeLabel(s.type);
    rows.append(h('li', null, h('span', { class: `status-dot ${st === 'done' ? 'done' : st === 'partial' ? 'partial' : ''}`, 'aria-hidden': 'true', text: st === 'done' ? '✓' : st === 'partial' ? '◐' : '' }), h('a', { href: Data.routeFor(s), style: 'flex:1', html: `${s.num ? `<span class="num">${s.num}</span> ` : ''}${U.inline(s.title)}` }), h('span', { class: 'sr-only', text: st ? `, ${st}` : '' }), extra ? UI.badge(extra, Data.labelKind(extra) === 'muted' ? (s.type === 'lab' ? 'good' : 'muted') : Data.labelKind(extra)) : null, h('span', { class: 'small muted num', text: `${s.minutes} min` })));
  }
  page.append(h('section', { class: 'section' }, h('h2', { text: 'Sessions' }), h('div', { class: 'card' }, rows)));
  page.append(
    h('section', { class: 'section grid grid-2' },
      h('div', { class: 'card' }, h('h3', { style: 'margin-top:0', text: 'Module quiz' }), h('p', { class: 'small muted', text: `${m.quiz.length} questions across all lessons, with an explanation for every option.` }), h('div', { class: 'btn-row' }, h('a', { class: 'btn btn-primary', href: `#/practice/quiz/${m.id}`, text: 'Take the quiz' }), h('a', { class: 'btn', href: `#/practice/quiz/${m.id}?placement=1`, text: 'I already know this: test me' }))),
      h('div', { class: 'card' }, h('h3', { style: 'margin-top:0', text: 'Cheat sheets' }), h('ul', { class: 'list-plain' }, (m.cheatsheets || []).map((c) => h('li', { style: 'margin:4px 0' }, h('a', { href: `#/reference/cheatsheets/${c.id}`, html: U.inline(c.title) })))))),
  );
  page.append(sectionEl('summary', null, 'Module summary', h('div', { class: 'prose', html: m.summary })));
  page.append(sectionEl('refs', null, 'References', h('ul', null, (m.refs || []).map((r) => h('li', null, h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer', html: U.inline(r.title) }))))));
  main.append(page);
});

// ---------------- Lesson page ----------------
function adjacent(ref) {
  const all = Data.get().sessions;
  const i = all.findIndex((s) => s.ref === ref);
  return { prev: i > 0 ? all[i - 1] : null, next: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
}
function prevNext(ref) {
  const { prev, next } = adjacent(ref);
  return h('nav', { class: 'spread section no-print', 'aria-label': 'Previous and next' }, prev ? h('a', { class: 'btn', href: Data.routeFor(prev) }, UI.icon('back'), h('span', { html: `Previous: ${U.inline(prev.title)}` })) : h('span'), next ? h('a', { class: 'btn', href: Data.routeFor(next) }, h('span', { html: `Next: ${U.inline(next.title)}` }), UI.icon('arrow')) : h('span'));
}
function sayTimer(seconds = 45) {
  let left = seconds;
  let t = null;
  const face = h('span', { class: 'num', style: 'font-weight:750;min-width:3ch;display:inline-block' });
  const btn = h('button', { type: 'button', class: 'btn btn-sm' });
  const draw = () => {
    face.textContent = `${left}s`;
    btn.replaceChildren(UI.icon(t ? 'pause' : 'play'), document.createTextNode(t ? 'Pause' : left < seconds ? 'Resume' : 'Practise aloud (45 s)'));
  };
  btn.addEventListener('click', () => {
    if (t) {
      clearInterval(t);
      t = null;
    } else {
      if (left === 0) left = seconds;
      t = setInterval(() => {
        left--;
        if (left <= 0) {
          clearInterval(t);
          t = null;
          left = 0;
          UI.announce('Time. Compare what you said with the model answer.');
        }
        draw();
      }, 1000);
    }
    draw();
  });
  draw();
  const el = h('div', { class: 'btn-row' }, btn, face);
  el.destroy = () => clearInterval(t);
  return el;
}
function flipCard(c) {
  let back = false;
  const face = h('div', { class: 'face', html: U.inline(c.front) });
  const label = h('span', { class: 'face-label', text: 'Question' });
  const card = h('button', { type: 'button', class: 'flash-card', style: 'min-height:150px;width:100%', on: { click: () => { back = !back; label.textContent = back ? 'Answer' : 'Question'; face.className = `face ${back ? 'back' : ''}`; face.innerHTML = U.inline(back ? c.back : c.front); } } }, label, face, h('span', { class: 'sr-only', text: ' Press to flip the card.' }));
  return h('div', { class: 'flash' }, card);
}

Router.route('#/learn/:m/:lesson', ({ m: mid, lesson: lid }, main) => {
  const info = Data.lesson(lid);
  if (!info || info.module.id !== mid) return Router.go('#/notfound');
  const { lesson: l, module: m } = info;
  Layout.setCrumbs([{ label: 'Learn', href: '#/learn' }, { label: `Module ${m.num}`, href: `#/learn/${m.id}` }, { label: `${l.num} ${l.title}` }]);
  const revision = !!Store.state.settings.revision;
  const cleanups = [];
  const page = h('article', { class: 'page lesson', 'aria-labelledby': 'lesson-title' });
  const done = Store.lessonDone(l.id);
  const doneBtn = h('button', { type: 'button', class: `btn ${done ? '' : 'btn-primary'}`, 'aria-pressed': done ? 'true' : 'false' });
  const drawDone = () => {
    const d = Store.lessonDone(l.id);
    doneBtn.className = `btn ${d ? '' : 'btn-primary'}`;
    doneBtn.setAttribute('aria-pressed', d ? 'true' : 'false');
    doneBtn.replaceChildren(UI.icon('check'), document.createTextNode(d ? 'Completed' : 'Mark complete'));
  };
  doneBtn.addEventListener('click', () => {
    const was = Store.lessonDone(l.id);
    Store.setLessonDone(l.id, !was);
    if (!was) {
      const s = Data.sessionFor(l.id);
      if (s && Plan.status(s.id) !== 'done') Store.setSession(s.id, { st: 'done', at: new Date().toISOString() });
      UI.toast(`Lesson ${l.num} complete. ${U.plural((l.recall.cards || []).length, 'flashcard')} added to your review deck.`);
      const mp = Plan.moduleProgress(m.id);
      if (mp.done === mp.total) UI.celebrate(`Module ${m.num} complete.`);
    }
    drawDone();
  });
  drawDone();
  const prereqs = (l.prereqs || []).map((id) => Data.lesson(id)).filter(Boolean);
  page.append(
    h('header', { class: 'page-head' }, h('p', { class: 'eyebrow', text: `Module ${m.num} · Lesson ${l.num}` }), h('h1', { id: 'lesson-title', html: U.inline(l.title) }), h('div', { class: 'meta-row' }, h('span', { class: 'row', style: 'gap:6px' }, UI.icon('clock'), `${l.minutes} min`), UI.badge(l.label, Data.labelKind(l.label)), prereqs.length ? h('span', null, 'Before this: ', prereqs.map((x, i) => [i ? ', ' : '', h('a', { href: `#/learn/${x.module.id}/${x.lesson.id}`, html: `${x.lesson.num} ${U.inline(x.lesson.title)}` })])) : null), h('div', { class: 'btn-row', style: 'margin-top:12px' }, doneBtn, revision ? UI.badge('Revision mode', 'self') : null)),
  );
  const toc = [];
  const add = (id, label, el) => {
    toc.push({ id, label });
    page.append(el);
  };
  if (!revision) {
    add('simple', 'In simple words', sectionEl('simple', 2, 'In simple words', h('div', { class: 'prose lead', html: l.simple })));
    add('analogy', 'Real-world analogy', sectionEl('analogy', 3, 'Real-world analogy', h('div', { class: 'prose', html: l.analogy.text }), h('div', { class: 'callout callout-note' }, h('p', { class: 'callout-title', text: 'Where the analogy stops' }), h('div', { html: l.analogy.limit }))));
    add('how', 'How it works', sectionEl('how', 4, 'How it works', h('div', { class: 'prose', html: l.how })));
    const ex = sectionEl('example', 5, 'Worked example');
    if (l.example.intro) ex.append(h('div', { class: 'prose', html: l.example.intro }));
    ex.append(l.example.tabs.length > 1 ? UI.tabs(l.example.tabs.map((t) => ({ label: t.label, panel: () => exampleTab(t) })), { label: 'Example variants' }) : exampleTab(l.example.tabs[0] || {}));
    if (l.example.after) ex.append(h('div', { class: 'prose', html: l.example.after }));
    add('example', 'Worked example', ex);
    const tr = sectionEl('try', 6, 'Try it');
    l.tryIt.forEach((q, i) => tr.append(Quiz.render(q, { number: `Task ${i + 1}`, makeCard: Quiz.makeCardFrom(`${l.num} ${l.title}`), onResult: (r) => Store.recordAttempt({ q: l.id + ':try', results: r.ok === null ? {} : { [q.id]: r.ok }, score: r.ok ? 1 : 0, total: r.ok === null ? 0 : 1, secs: 0 }) }).el));
    if (l.widget) {
      const slot = h('div', { class: 'sim-slot' });
      tr.append(slot);
      let inst = null;
      const io = new IntersectionObserver((en) => {
        if (en.some((e) => e.isIntersecting) && !inst) {
          inst = Widgets.mount(l.widget, slot);
          io.disconnect();
        }
      });
      io.observe(slot);
      cleanups.push(() => {
        io.disconnect();
        inst && inst.destroy();
      });
    }
    add('try', 'Try it', tr);
  }
  add('mistakes', revision ? 'Traps' : 'Common mistakes', sectionEl('mistakes', revision ? null : 7, revision ? 'Traps' : 'Common mistakes', h('div', { class: 'stack' }, l.mistakes.map((x) => h('div', { class: 'card', style: 'padding:14px 16px' }, h('div', { class: 'row', style: 'align-items:flex-start;gap:10px' }, h('span', { class: 'badge badge-danger', text: 'Mistake' }), h('div', { style: 'flex:1', html: x.mistake })), h('div', { class: 'row', style: 'align-items:flex-start;gap:10px;margin-top:6px' }, h('span', { class: 'badge badge-ok', text: 'Fix' }), h('div', { style: 'flex:1', html: x.fix })))))));
  if (revision) {
    const tmp = document.createElement('template');
    tmp.innerHTML = l.how;
    const tables = [...tmp.content.querySelectorAll('.table-wrap')];
    if (tables.length) add('tables', 'Key tables', sectionEl('tables', null, 'Key tables', ...tables));
  } else {
    add('production', 'In production', sectionEl('production', 8, 'In production', h('div', { class: 'prose', html: l.production })));
    const deeper = h('details', { class: 'acc', 'data-print-open': '' }, h('summary', { text: 'Show the deeper explanation' }), h('div', { class: 'acc-body prose', html: l.deeper }));
    add('deeper', 'Go deeper', sectionEl('deeper', 9, 'Go deeper (optional)', deeper));
  }
  const say = sayTimer(45);
  cleanups.push(() => say.destroy());
  add('interview', 'Say this in the interview', sectionEl('interview', revision ? null : 10, 'Say this in the interview', h('div', { class: 'callout callout-interview' }, h('p', { class: 'callout-title', text: 'A 30 to 45 second answer' }), h('div', { html: l.interview.answer })), say, h('h3', { text: 'Likely follow-ups' }), l.interview.followUps.map((f) => UI.acc(f.q, h('div', { html: f.a })))));
  const rc = sectionEl('recall', revision ? null : 11, 'Quick recall', h('p', { class: 'lead', html: `<strong>${U.inline(l.recall.line)}</strong>` }), h('div', { class: 'grid grid-2' }, l.recall.cards.map(flipCard)), h('p', { class: 'small muted', text: Store.lessonDone(l.id) ? 'These cards are in your review deck.' : 'These cards join your review deck when you mark the lesson complete.' }), h('h3', { text: 'Three quick questions' }), l.quick.map((q, i) => Quiz.render(q, { number: `Q${i + 1}`, makeCard: Quiz.makeCardFrom(`${l.num} ${l.title}`), onResult: (r) => Store.recordAttempt({ q: l.id + ':quick', results: { [q.id]: r.ok }, score: r.ok ? 1 : 0, total: 1, secs: 0 }) }).el));
  add('recall', 'Quick recall', rc);
  if (revision) page.append(h('p', null, (m.cheatsheets || []).map((c) => h('a', { class: 'btn', href: `#/reference/cheatsheets/${c.id}`, style: 'margin:4px', html: `Cheat sheet: ${U.inline(c.title)}` }))));
  add('refs', 'Official references', sectionEl('refs', revision ? null : 12, 'Official references', h('ul', null, l.refs.map((r) => h('li', null, h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer', html: U.inline(r.title) }), h('span', { class: 'small muted', text: ` · ${new URL(r.url).hostname}` }))))));
  // notes
  const noteId = U.uid('note');
  const ta = h('textarea', { id: noteId, rows: 5, placeholder: 'Write the idea in your own words, a question to ask, or a link to your lab code.' });
  ta.value = Store.note(l.id);
  const status = h('span', { class: 'small muted', 'aria-live': 'polite' });
  const saveNote = U.debounce(() => {
    Store.setNote(l.id, ta.value);
    status.textContent = 'Saved.';
  }, 500);
  ta.addEventListener('input', () => {
    status.textContent = 'Saving…';
    saveNote();
  });
  cleanups.push(() => saveNote.flush());
  add('notes', 'Your notes', h('section', { class: 'section note-box', id: 'notes', 'data-section': 'notes', 'aria-labelledby': 'notes-h' }, h('h2', { id: 'notes-h', text: 'Your notes' }), h('div', { class: 'field' }, h('label', { for: noteId, class: 'sr-only', text: 'Notes for this lesson' }), ta), status));
  page.append(prevNext(l.id));
  main.append(page);
  Layout.setToc(toc);
  return () => cleanups.forEach((f) => f());
});

// ---------------- Lab page ----------------
Router.route('#/learn/:m/lab/:lab', ({ m: mid, lab: labId }, main) => {
  const info = Data.lab(labId);
  if (!info) return Router.go('#/notfound');
  const { lab, module: m } = info;
  Layout.setCrumbs([{ label: 'Learn', href: '#/learn' }, { label: `Module ${m.num}`, href: `#/learn/${m.id}` }, { label: `Lab: ${lab.title}` }]);
  const st = () => Store.state.labs[lab.id] || {};
  const page = h('article', { class: 'page' });
  const doneBtn = h('button', { type: 'button', class: 'btn' });
  const drawDone = () => {
    const d = !!st().done;
    doneBtn.className = `btn ${d ? '' : 'btn-primary'}`;
    doneBtn.setAttribute('aria-pressed', d ? 'true' : 'false');
    doneBtn.replaceChildren(UI.icon('check'), document.createTextNode(d ? 'Lab done' : 'Mark lab done'));
  };
  doneBtn.addEventListener('click', () => {
    const d = !st().done;
    Store.update((s) => ((s.labs[lab.id] ||= {}).done = d ? new Date().toISOString() : null), 'labs');
    const sess = Data.sessionFor(lab.id);
    if (d && sess && Plan.status(sess.id) !== 'done') Store.setSession(sess.id, { st: 'done', at: new Date().toISOString() });
    if (d) UI.toast('Lab marked done. Add the evidence to your project README.');
    drawDone();
  });
  drawDone();
  page.append(h('header', { class: 'page-head' }, h('p', { class: 'eyebrow', text: `Module ${m.num} · Lab` }), h('h1', { html: U.inline(lab.title) }), h('div', { class: 'meta-row' }, h('span', { class: 'row', style: 'gap:6px' }, UI.icon('clock'), `${lab.minutes} min`), lab.project ? h('a', { href: `#/projects/${lab.project}` }, UI.badge(`Project ${lab.project}`, 'good')) : null, h('code', { text: lab.dir })), h('div', { class: 'btn-row', style: 'margin-top:12px' }, doneBtn)));
  const toc = [];
  const add = (id, label, el) => {
    toc.push({ id, label });
    page.append(el);
  };
  add('goal', 'Goal', sectionEl('goal', 1, 'Goal', h('div', { class: 'prose', html: lab.goal }), h('div', { class: 'callout callout-tip' }, h('p', { class: 'callout-title', text: 'Done when' }), h('div', { html: lab.done }))));
  add('setup', 'Setup', sectionEl('setup', 2, 'Setup', h('div', { class: 'prose', html: lab.setup }), filesPanel(lab.files, lab.dir)));
  const steps = h('ol', { class: 'list-plain' });
  lab.steps.forEach((s, i) => {
    const id = U.uid('ls');
    const cb = h('input', { type: 'checkbox', id, checked: !!st().steps?.[i], on: { change: () => Store.update((x) => { const r = (x.labs[lab.id] ||= {}); r.steps = { ...(r.steps || {}), [i]: cb.checked }; }, 'labs') } });
    steps.append(h('li', { class: 'card', style: 'margin:12px 0' }, h('div', { class: 'row', style: 'align-items:flex-start' }, cb, h('label', { for: id, style: 'flex:1;margin:0' }, h('h3', { style: 'margin:0', html: `Step ${i + 1}. ${U.inline(s.title)}` }))), h('div', { class: 'prose', style: 'margin-top:8px', html: s.body })));
  });
  add('steps', 'Steps', sectionEl('steps', 3, 'Steps', steps));
  add('expected', 'Expected output', sectionEl('expected', 4, 'Expected output', h('div', { class: 'prose', html: lab.expected })));
  add('verify', 'Verify', sectionEl('verify', 5, 'Verify', h('div', { class: 'prose', html: lab.verify })));
  add('failures', 'If it fails', sectionEl('failures', 6, 'If it fails', lab.failures.map((f) => UI.acc(f.symptom, h('div', { html: f.fix })))));
  add('cleanup', 'Clean up', sectionEl('cleanup', 7, 'Clean up', h('div', { class: 'prose', html: lab.cleanup })));
  const rid = U.uid('refl');
  const ta = h('textarea', { id: rid, rows: 4 });
  ta.value = Store.note(lab.id);
  ta.addEventListener('input', U.debounce(() => Store.setNote(lab.id, ta.value), 500));
  add('reflection', 'Reflection', sectionEl('reflection', 8, 'Reflection', h('div', { class: 'prose', html: lab.reflection }), h('div', { class: 'field' }, h('label', { for: rid, text: 'Your answer (saved with your notes)' }), ta)));
  page.append(prevNext(lab.id));
  main.append(page);
  Layout.setToc(toc);
});

// ---------------- Review and checkpoint page ----------------
function weakestLessons(moduleIds, n = 3) {
  const att = Store.state.quiz.attempts;
  const stats = new Map();
  for (const a of att) {
    for (const [qid, ok] of Object.entries(a.results || {})) {
      const info = Data.question(qid);
      if (!info || !info.module || !moduleIds.includes(info.module.id)) continue;
      const key = info.lesson ? info.lesson.id : info.module.id;
      const s = stats.get(key) || { ok: 0, n: 0, info };
      s.n++;
      if (ok) s.ok++;
      stats.set(key, s);
    }
  }
  return [...stats.entries()]
    .map(([k, s]) => ({ key: k, acc: Math.round((s.ok / s.n) * 100), n: s.n, info: s.info }))
    .filter((x) => x.n >= 1)
    .sort((a, b) => a.acc - b.acc || b.n - a.n)
    .slice(0, n);
}

Router.route('#/learn/:m/closing', ({ m: mid }, main) => {
  const m = Data.module(mid);
  if (!m || !m.closing) return Router.go('#/notfound');
  const c = m.closing;
  Layout.setCrumbs([{ label: 'Learn', href: '#/learn' }, { label: `Module ${m.num}`, href: `#/learn/${m.id}` }, { label: c.title }]);
  const page = h('article', { class: 'page' });
  const sess = Data.sessionFor(c.id);
  page.append(UI.pageHead(`Module ${m.num} · ${Data.typeLabel(c.type)} · ${c.minutes} min`, c.title, c.type === 'checkpoint' ? 'A checkpoint closes a phase: a mixed test across the phase, a practical task and a spoken question. Finishing it marks the phase complete.' : 'A weekly review: a mixed quiz that interleaves earlier modules, your due flashcards, your weakest topic, and a spoken question.'));
  if (sess) page.append(h('div', { class: 'btn-row', style: 'margin-bottom:16px' }, h('a', { class: 'btn btn-primary', href: `#/session/${sess.id}` }, 'Run this as a session with a timer', UI.icon('arrow'))));
  const toc = [];
  const add = (id, label, el) => {
    toc.push({ id, label });
    page.append(el);
  };
  c.steps.forEach((s, i) => {
    const id = { 'mixed-quiz': 'mixed', flashcards: 'cards', weakest: 'weakest', spoken: 'spoken', practical: 'practical', mock: 'mock', checklist: 'checklist' }[s.kind] || `step${i}`;
    const sec = sectionEl(id, i + 1, `${s.title} · ${s.minutes} min`);
    if (s.body) sec.append(h('div', { class: 'prose', html: s.body }));
    if (s.kind === 'mixed-quiz') {
      const mods = (s.from || [m.id]).map((x) => Data.module(x)).filter(Boolean);
      sec.append(h('p', { html: `${s.count || 12} questions interleaved from ${mods.map((x) => `Module ${x.num}`).join(', ')}, weighted towards questions you missed before.` }), h('a', { class: 'btn btn-primary', href: `#/practice/mixed/${c.id}`, text: 'Start the mixed quiz' }));
    } else if (s.kind === 'flashcards') {
      sec.append(h('p', { text: `${U.plural(SRS.due().length, 'card')} due now.` }), h('a', { class: 'btn', href: '#/practice/cards', text: 'Review due flashcards' }));
    } else if (s.kind === 'weakest') {
      const from = c.steps.find((x) => x.kind === 'mixed-quiz')?.from || [m.id];
      const weak = weakestLessons(from);
      sec.append(weak.length ? h('ul', { class: 'list-plain list-rows' }, weak.map((w) => h('li', null, h('span', { class: 'badge badge-warn num', text: `${w.acc}%` }), w.info.lesson ? h('a', { href: `#/learn/${w.info.module.id}/${w.info.lesson.id}`, style: 'flex:1', html: `${w.info.lesson.num} ${U.inline(w.info.lesson.title)}` }) : h('a', { href: `#/learn/${w.info.module.id}`, style: 'flex:1', html: `Module ${w.info.module.num} quiz` }), h('span', { class: 'small muted', text: `${w.n} answers` })))) : h('p', { class: 'muted', text: 'Take the mixed quiz first; your weakest lessons appear here from your answers.' }));
    } else if (s.kind === 'spoken' && c.spoken) {
      const tm = UI.timer({ minutes: 10, onLog: () => {} });
      sec.append(h('div', { class: 'callout callout-interview' }, h('p', { class: 'callout-title', text: 'Spoken question (10 minutes)' }), U.il(c.spoken.q, 'p')), h('p', { class: 'small muted', text: 'Answer aloud, ideally recording yourself. Then compare with what a strong answer covers.' }), UI.acc('What a strong answer covers', h('ul', null, c.spoken.points.map((x) => U.il(x, 'li')))), UI.acc('Model answer', h('div', { html: c.spoken.model })));
    } else if (s.kind === 'practical' && c.practical) {
      const pr = c.practical;
      const ck = Store.state.checklists[c.id] || {};
      sec.append(h('div', { class: 'card accent' }, h('h3', { style: 'margin-top:0', html: U.inline(pr.title) }), h('div', { class: 'prose', html: pr.brief })), (pr.steps || []).map((x, k) => UI.acc(`Guidance ${k + 1}: ${x.title}`, h('div', { html: x.body }))), filesPanel(pr.files, pr.dir, 'Practical files'), h('h3', { text: 'Checklist' }), h('div', null, (pr.checklist || []).map((item, k) => { const id = U.uid('pc'); const cb = h('input', { type: 'checkbox', id, checked: !!ck[k], on: { change: () => Store.update((x) => ((x.checklists[c.id] ||= {})[k] = cb.checked), 'checklists') } }); return h('div', { class: 'check' }, cb, h('label', { for: id, html: U.inline(item) })); })), UI.acc('Model solution (open after your attempt)', h('div', { html: pr.model })));
    } else if (s.kind === 'mock') {
      sec.append(h('p', { text: 'Run the back-end deep dive mock: a capstone walkthrough, three decisions drilled and one failure story, scored with the five-dimension rubric.' }), h('a', { class: 'btn btn-primary', href: '#/interview/mock/deep-dive', text: 'Start the 60-minute mock interview' }));
    } else if (s.kind === 'checklist') {
      sec.append(h('p', { text: 'Tick every capstone acceptance item with evidence on the P4 project page.' }), h('a', { class: 'btn', href: '#/projects/P4?s=acceptance', text: 'Open the capstone acceptance checklist' }));
    }
    add(id, s.title, sec);
  });
  page.append(prevNext(c.id));
  main.append(page);
  Layout.setToc(toc);
});
