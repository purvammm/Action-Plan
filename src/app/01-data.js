// Course data: decoded from the gzip+base64 block the build embeds, then indexed.

const Data = (() => {
  const D = {
    course: {}, modules: [], sessions: [], interview: [], drills: null, certs: null, glossary: [],
    cheatsheets: [], pages: {}, sources: { versions: [], sources: [] }, projects: [], recordings: {}, totals: {},
  };
  const idx = { module: new Map(), lesson: new Map(), lab: new Map(), session: new Map(), sessionByRef: new Map(), closing: new Map(), question: new Map(), card: new Map(), gloss: new Map(), sheet: new Map(), iq: new Map(), project: new Map(), practical: new Map() };

  async function decode() {
    const el = document.getElementById('course-data');
    if (!el) throw new Error('Course data block is missing from the page.');
    const text = el.textContent.trim();
    if (el.dataset.encoding !== 'gzip-base64') return JSON.parse(text);
    const bin = atob(text);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot decompress the course data (DecompressionStream is missing). Please use a current version of Chrome, Edge, Firefox or Safari.');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(stream).text());
  }

  function index() {
    for (const m of D.modules) {
      idx.module.set(m.id, m);
      for (const l of m.lessons) {
        idx.lesson.set(l.id, { lesson: l, module: m });
        for (const q of [...(l.tryIt || []), ...(l.quick || [])]) idx.question.set(q.id, { q, module: m, lesson: l, kind: (l.tryIt || []).includes(q) ? 'try' : 'quick' });
        for (const c of l.recall?.cards || []) idx.card.set(c.id, { card: c, lesson: l, module: m });
      }
      for (const lab of m.labs || []) idx.lab.set(lab.id, { lab, module: m });
      if (m.closing) {
        idx.closing.set(m.closing.id, { closing: m.closing, module: m });
        if (m.closing.practical) idx.practical.set(m.closing.id, m.closing.practical);
      }
      for (const q of m.quiz || []) idx.question.set(q.id, { q, module: m, kind: 'quiz' });
    }
    for (const s of D.sessions) {
      idx.session.set(s.id, s);
      idx.sessionByRef.set(s.ref, s);
    }
    for (const g of D.glossary) idx.gloss.set(U.slug(g.term), g);
    for (const c of D.cheatsheets) idx.sheet.set(c.id, c);
    for (const q of D.interview) idx.iq.set(q.id, q);
    for (const p of D.projects || []) idx.project.set(p.id, p);
    for (const q of D.certs?.practice || []) idx.question.set(q.id, { q, kind: 'cert' });
  }

  const api = {
    get: () => D,
    async load() {
      Object.assign(D, await decode());
      index();
      return D;
    },
    module: (id) => idx.module.get(id),
    lesson: (id) => idx.lesson.get(id),
    lab: (id) => idx.lab.get(id),
    session: (id) => idx.session.get(id),
    sessionFor: (ref) => idx.sessionByRef.get(ref),
    closing: (id) => idx.closing.get(id),
    question: (id) => idx.question.get(id),
    card: (id) => idx.card.get(id),
    term: (slug) => idx.gloss.get(slug),
    sheet: (id) => idx.sheet.get(id),
    iq: (id) => idx.iq.get(id),
    project: (id) => idx.project.get(id),
    phase: (n) => (D.course.phases || []).find((p) => p.n === n),
    // where a session lives in the app
    routeFor(s) {
      if (!s) return '#/today';
      if (s.type === 'lesson') return `#/learn/${s.module}/${s.ref}`;
      if (s.type === 'lab') return `#/learn/${s.module}/lab/${s.ref}`;
      return `#/learn/${s.module}/closing`;
    },
    sessionsOf: (moduleId) => D.sessions.filter((s) => s.module === moduleId),
    allLessons: () => D.modules.flatMap((m) => m.lessons.map((l) => ({ lesson: l, module: m }))),
    allLabs: () => D.modules.flatMap((m) => (m.labs || []).map((lab) => ({ lab, module: m }))),
    labelKind: (label) => ({ Core: 'core', 'High priority': 'high', 'Good to know': 'good' })[label] || 'muted',
    typeLabel: (t) => ({ lesson: 'Lesson', lab: 'Lab', review: 'Review', checkpoint: 'Checkpoint' })[t] || t,
  };
  return api;
})();
