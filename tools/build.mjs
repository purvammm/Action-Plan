#!/usr/bin/env node
// Build docker-kubernetes-course.html from src/. Never edit the HTML by hand.
//   node tools/build.mjs            development build (missing content and recordings are allowed, with warnings)
//   node tools/build.mjs --release  release build: validation errors, warnings and unrecorded examples fail the build
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { loadAll, validateAll, planItems, ROOT, DOMAINS } from './lib/content.mjs';
import { validateExtras, INTERVIEW_CATS } from './lib/extras.mjs';
import { makeMarkdown, stripHtml, slug } from './lib/markdown.mjs';
import { renderDiagram } from './lib/diagram.mjs';
import { readRecording, tabHash, ENV_INFO } from './examples.mjs';

const release = process.argv.includes('--release');
const OUT = join(ROOT, 'docker-kubernetes-course.html');
const md = makeMarkdown();
const B = (s) => md.block(s);
const I = (s) => md.inline(s);
const warnings = [];

const all = loadAll();
const v = validateAll(all);
validateExtras(all, v.errs, v.warn);
if (v.errs.length) {
  for (const e of v.errs) console.error('ERROR: ' + e);
  if (release) { console.error(`Build stopped: ${v.errs.length} validation errors.`); process.exit(1); }
}
if (release && v.warn.length) { for (const w of v.warn) console.error('warn: ' + w); console.error('Release build stopped: warnings present.'); process.exit(1); }

const { course } = all;
const plan = planItems(course);
const RUN_LABEL = {
  kwok: 'Recorded from a real run · Kubernetes 1.38 control plane, KWOK-simulated nodes',
  tools: 'Recorded from a real run · Linux tools',
  kind: 'Recorded from a real run · kind cluster, Kubernetes 1.37',
  docker: 'Recorded from a real run · Docker Engine 29',
  host: 'Recorded from a real run · Ubuntu 24.04 host',
  kubeadm: 'Recorded from a real run · single-node kubeadm cluster',
  none: 'Illustrative (not run)',
};

// ------------------------------------------------------------------ rendering
function question(q, extra = {}) {
  const o = { id: q.id, type: q.type, topic: q.topic || null, q: B(q.q || q.prompt), ...extra };
  if (q.options) o.options = q.options.map((x) => ({ text: I(String(x.text)), correct: !!x.correct, why: I(String(x.why || '')) }));
  if (q.items) o.items = q.items.map((x) => I(String(x)));
  if (q.pairs) o.pairs = q.pairs.map(([a, b]) => [I(String(a)), I(String(b))]);
  if (q.answers) o.answers = q.answers.map(String);
  if (q.explain) o.explain = B(q.explain);
  return o;
}

function tryIt(t) {
  const o = { id: t.id, type: t.type, prompt: B(t.prompt), explain: t.explain ? B(t.explain) : '' };
  if (t.options) o.options = t.options.map((x) => ({ text: I(String(x.text)), correct: !!x.correct, why: I(String(x.why || '')) }));
  if (t.blanks) o.blanks = t.blanks.map((b) => b.map(String));
  if (t.answers) o.answers = t.answers.map(String);
  if (t.model != null) o.model = t.type === 'fixbug' ? B(t.model) : String(t.model);
  if (t.items) o.items = t.items.map((x) => I(String(x)));
  if (t.starter != null) o.starter = String(t.starter);
  if (t.checks) o.checks = t.checks;
  if (t.selfCheck) o.selfCheck = t.selfCheck.map((x) => I(String(x)));
  if (t.hint) o.hint = I(t.hint);
  return o;
}

function filterOut(out, step) {
  let s = String(out ?? '');
  let note = '';
  if (step.grep) { const re = new RegExp(step.grep); s = s.split('\n').filter((l) => re.test(l)).join('\n'); note = 'filtered'; }
  if (step.trim) { const lines = s.split('\n'); if (lines.length > step.trim) { s = lines.slice(0, step.trim).join('\n'); note = note ? note + ', trimmed' : 'trimmed'; } }
  return { s, note };
}

function example(lesson) {
  const ex = lesson.example;
  if (!ex) return null;
  const tabs = (ex.tabs || []).map((t, i) => {
    const rec = t.run === 'none' ? null : readRecording(lesson.id, i);
    let status = 'illustrative';
    if (t.run !== 'none') status = !rec ? 'missing' : rec.hash !== tabHash(t) ? 'stale' : 'recorded';
    if (status === 'missing' || status === 'stale') {
      const msg = `${lesson.id} example tab ${i + 1} (${t.run}) is ${status === 'missing' ? 'not recorded' : 'stale (changed since recording)'}`;
      warnings.push(msg);
      if (release) v.errs.push(msg);
    }
    const steps = t.steps.filter((s) => s.show !== false || true).map((s, j) => {
      const r = rec && status !== 'missing' ? rec.steps[j] : null;
      const raw = t.run === 'none' ? s.out : r ? r.out : null;
      const f = raw == null ? { s: null, note: '' } : filterOut(raw, s);
      return { cmd: String(s.cmd), out: f.s, note: f.note, exit: r ? r.exit : null, lang: s.lang || 'text', hidden: s.show === false };
    });
    return {
      label: t.label || '', run: t.run, status,
      badge: status === 'recorded' ? RUN_LABEL[t.run] : status === 'illustrative' ? RUN_LABEL.none : 'Not yet recorded (output pending)',
      env: rec ? rec.env : (t.run === 'none' ? '' : ENV_INFO[t.run] || ''),
      recordedAt: rec ? rec.recordedAt.slice(0, 10) : null,
      files: (t.files || []).filter((f) => f.show !== false).map((f) => ({ path: f.path, lang: f.lang || (extname(f.path).slice(1) || 'text'), content: String(f.content) })),
      steps, after: B(t.after),
    };
  });
  return { intro: B(ex.intro), tabs, after: B(ex.after) };
}

function renderHow(lesson) {
  let html = B(lesson.how);
  for (const d of lesson.diagrams || []) {
    const svg = renderDiagram(d);
    html = html.replace(new RegExp(`<p>\\s*\\{\\{diagram:${d.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\}\\}\\s*</p>`), svg).replace(`{{diagram:${d.id}}}`, svg);
  }
  return html;
}

const lessons = {};
const questions = {};
const flashcards = {};
const labs = {};
const modules = [];
const moduleOrder = Object.keys(course.modules);
for (const [mi, mid] of moduleOrder.entries()) {
  const cm = course.modules[mid];
  const m = all.modules[mid] || { id: mid, title: cm.title };
  const lessonIds = cm.plan.flat().filter((x) => /^l\d/.test(x));
  const labIds = cm.plan.flat().filter((x) => x.startsWith('lab'));
  for (const l of m.lessons || []) {
    for (const [k, q] of (l.quick || []).entries()) questions[q.id] = question(q, { module: mid, topic: l.id, quick: true, n: k + 1 });
    (l.flashcards || []).forEach((f, k) => { flashcards[`fc-${l.id}-${k + 1}`] = { id: `fc-${l.id}-${k + 1}`, q: I(f.q), a: I(f.a), lesson: l.id, module: mid }; });
    lessons[l.id] = {
      id: l.id, n: l.n, title: l.title, minutes: l.minutes, label: l.label, module: mid, prereqs: l.prereqs || [], domains: l.domains || [], keywords: l.keywords || [],
      simple: B(l.simple), analogy: B(l.analogy), analogyLimit: I(String(l.analogyLimit || '').trim()), how: renderHow(l),
      example: example(l), tryIt: (l.tryIt || []).map(tryIt),
      mistakes: (l.mistakes || []).map((x) => ({ mistake: I(x.mistake), fix: I(x.fix) })),
      production: B(l.production), deeper: B(l.deeper),
      interview: l.interview ? { answer: B(l.interview.answer), followUps: (l.interview.followUps || []).map((f) => ({ q: I(f.q), a: I(f.a) })) } : null,
      recall: I(l.recall), flashcards: (l.flashcards || []).map((_, k) => `fc-${l.id}-${k + 1}`),
      quick: (l.quick || []).map((q) => q.id), refs: l.refs || [],
      headings: [...String(l.how || '').matchAll(/^###\s+(.+)$/gm)].map((x) => ({ id: 'h-' + slug(I(x[1])), text: stripHtml(I(x[1])) })),
    };
  }
  for (const q of m.quiz || []) questions[q.id] = question(q, { module: mid });
  for (const lab of m.labs || []) {
    labs[lab.id] = {
      id: lab.id, title: lab.title, minutes: lab.minutes, module: mid, folder: lab.folder, env: lab.env, project: lab.project || null,
      goal: B(lab.goal), done: B(lab.done), peakMemory: lab.peakMemory, setup: B(lab.setup),
      steps: (lab.steps || []).map((s) => ({ title: I(s.title), body: B(s.body), expect: s.expect ? String(s.expect) : '' })),
      verify: B(lab.verify), failures: (lab.failures || []).map((f) => ({ symptom: I(f.symptom), cause: I(f.cause || ''), fix: I(f.fix) })),
      cleanup: B(lab.cleanup), reflection: I(lab.reflection),
    };
  }
  modules.push({
    id: mid, n: mi + 1, title: cm.title, phase: cm.phase, sessions: cm.sessions, plan: cm.plan,
    written: !!all.modules[mid] && (m.lessons || []).length === lessonIds.length,
    intro: B(m.intro), objectives: (m.objectives || []).map((x) => I(x)), lessons: lessonIds, labs: labIds,
    quiz: (m.quiz || []).map((q) => q.id), summary: B(m.summary), cheatsheet: B(m.cheatsheet), refs: m.refs || [],
  });
}

// sessions with titles and minutes
const sessions = plan.map((s) => {
  let title = '', minutes = 60;
  if (s.kind === 'lesson') title = s.refs.map((id) => (lessons[id] ? `${lessons[id].n} ${lessons[id].title}` : id)).join(' + ');
  else if (s.kind === 'lab') { title = labs[s.refs[0]] ? `Lab: ${labs[s.refs[0]].title}` : `Lab ${s.refs[0]}`; minutes = labs[s.refs[0]]?.minutes || 60; }
  else if (s.kind === 'review') { title = course.reviews[s.refs[0]].title; minutes = course.reviews[s.refs[0]].minutes; }
  else if (s.kind === 'checkpoint') { title = course.checkpoints[s.refs[0]].title; minutes = course.checkpoints[s.refs[0]].minutes; }
  return { id: s.id, n: s.n, kind: s.kind, module: s.module, refs: s.refs, minutes, title };
});

// ------------------------------------------------------------------ extras
const rmd = (o, keys) => { const c = { ...o }; for (const k of keys) if (c[k] != null) c[k] = typeof c[k] === 'string' ? B(c[k]) : c[k]; return c; };
const interviewQs = Object.entries(all.interview || {}).filter(([k]) => k.startsWith('questions')).flatMap(([, f]) => f?.questions || [])
  .map((q) => ({ ...q, q: I(q.q), answer: B(q.answer), why: B(q.why), followUps: (q.followUps || []).map((f) => ({ q: I(f.q), a: B(f.a) })) }));
const practice = all.interview?.practice || {};
const interview = {
  cats: INTERVIEW_CATS,
  questions: interviewQs,
  drills: (practice.drills || []).map((d) => ({ ...d, prompt: B(d.prompt), clues: (d.clues || []).map(I), rootCause: B(d.rootCause), fix: B(d.fix), talkTrack: B(d.talkTrack) })),
  designs: (practice.designs || []).map((d) => ({ ...rmd(d, ['brief', 'model']), rubric: (d.rubric || []).map(I) })),
  mocks: (practice.mocks || []).map((d) => rmd(d, ['structure', 'intro'])),
  rubric: practice.rubric ? { ...practice.rubric, dimensions: (practice.rubric.dimensions || []).map((d) => ({ ...d, levels: Object.fromEntries(Object.entries(d.levels || {}).map(([k, x]) => [k, I(x)])) })), examples: (practice.rubric.examples || []).map((e) => rmd(e, ['question', 'answer', 'why'])) } : null,
  star: (practice.star || []).map((s) => rmd(s, ['prompt'])),
  certs: B(practice.certs || ''),
};
const cpFiles = Object.entries(all.pages || {}); void cpFiles;
const checkpoints = {};
for (const [id, c] of Object.entries(course.checkpoints)) {
  const extra = (all.checkpoints?.checkpoints || []).find((x) => x.id === id) || null;
  checkpoints[id] = { id, ...c, content: extra ? JSON.parse(JSON.stringify(extra, (k, val) => (typeof val === 'string' && ['brief', 'prompt', 'body', 'intro', 'model', 'notes'].includes(k) ? B(val) : val))) : null };
}
const reviews = Object.fromEntries(Object.entries(course.reviews).map(([id, r]) => [id, { id, ...r, drill: I(r.drill) }]));
const glossary = (all.glossary?.terms || []).map((t) => ({ ...t, def: I(t.def) })).sort((a, b) => a.term.localeCompare(b.term));
const cheatsheets = (all.cheatsheets?.sheets || []).map((s) => ({ ...s, body: B(s.body) }));
const pages = {};
for (const [id, p] of Object.entries(all.pages || {})) {
  pages[id] = JSON.parse(JSON.stringify(p, (k, val) => (typeof val === 'string' && ['intro', 'body', 'notes', 'description', 'steps', 'text', 'why'].includes(k) ? B(val) : val)));
  for (const d of p.diagrams || []) pages[id].svg = { ...(pages[id].svg || {}), [d.id]: renderDiagram(d) };
}
const projects = (all.projects?.projects || []).map((p) => JSON.parse(JSON.stringify(p, (k, val) => (typeof val === 'string' && ['problem', 'readme', 'publish', 'intro', 'body', 'features'].includes(k) ? (k === 'readme' ? val : B(val)) : val))));
const exams = (all.exams?.exams || []).map((e) => ({ ...rmd(e, ['intro', 'setup', 'notes']), tasks: (e.tasks || []).map((t) => rmd(t, ['task', 'solution', 'context', 'hints'])) }));
const drills = (all.drills?.drills || []).map((d) => {
  const recP = join(ROOT, 'research', 'recordings', 'drills', `${d.id}.json`);
  const rec = existsSync(recP) ? JSON.parse(readFileSync(recP, 'utf8')) : null;
  if (!rec) warnings.push(`drill ${d.id} has no recording`);
  return { ...rmd(d, ['symptom', 'fix', 'prevention']), cause: { options: (d.cause?.options || []).map((o) => ({ text: I(o.text), correct: !!o.correct, why: I(o.why) })) }, rec };
});
const widgets = {};
for (const [id, w] of Object.entries(all.widgets || {})) widgets[id] = w;
const recW = join(ROOT, 'research', 'recordings', 'widgets');
if (existsSync(recW)) for (const f of readdirSync(recW).filter((f) => f.endsWith('.json'))) widgets['rec:' + f.replace(/\.json$/, '')] = JSON.parse(readFileSync(join(recW, f), 'utf8'));

// ------------------------------------------------------------------ lab files
const files = {};
let fileBytes = 0;
const TEXT_EXT = new Set(['', '.md', '.sh', '.ps1', '.yaml', '.yml', '.txt', '.json', '.java', '.py', '.go', '.xml', '.properties', '.toml', '.html', '.css', '.js', '.conf', '.env', '.sql', '.tpl', '.cfg', '.ini', '.dockerfile', '.gitignore', '.dockerignore', '.hcl', '.mod', '.sum', '.cel', '.rego', '.k6', '.lock', '.service']);
function addFiles(dir) {
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    const st = statSync(p);
    if (st.isDirectory()) { if (!['node_modules', 'target', '.git', 'build', '__pycache__', '.gradle'].includes(f)) addFiles(p); continue; }
    if (!TEXT_EXT.has(extname(f).toLowerCase()) && !/^(Dockerfile|Makefile|\.env\.example|mvnw|gradlew|Chart\.lock)/.test(f)) continue;
    if (st.size > 200 * 1024) { warnings.push(`skipped large file ${relative(ROOT, p)} (${st.size} bytes)`); continue; }
    files[relative(ROOT, p)] = readFileSync(p, 'utf8');
    fileBytes += st.size;
  }
}
addFiles(join(ROOT, 'labs'));

// ------------------------------------------------------------------ search index
const search = [];
for (const l of Object.values(lessons)) search.push({ t: 'lesson', id: l.id, title: `${l.n} ${l.title}`, text: (stripHtml(l.simple) + ' ' + l.keywords.join(' ') + ' ' + stripHtml(l.how).slice(0, 600)).slice(0, 900), route: `#/learn/${l.module}/${l.id}` });
for (const lab of Object.values(labs)) search.push({ t: 'lab', id: lab.id, title: lab.title, text: stripHtml(lab.goal).slice(0, 300), route: `#/learn/${lab.module}/${lab.id}` });
for (const q of interviewQs) search.push({ t: 'question', id: q.id, title: stripHtml(q.q), text: stripHtml(q.answer).slice(0, 300), route: `#/interview/q/${q.id}` });
for (const g of glossary) search.push({ t: 'term', id: 'g-' + slug(g.term), title: g.term, text: stripHtml(g.def) + ' ' + (g.aliases || []).join(' '), route: `#/reference/glossary/${encodeURIComponent(g.term)}` });
for (const c of cheatsheets) {
  search.push({ t: 'cheatsheet', id: c.id, title: c.title, text: stripHtml(c.body).slice(0, 400), route: `#/reference/cheatsheets/${c.id}` });
  for (const m of c.body.matchAll(/<code class="lang-(?:bash|console)">([\s\S]*?)<\/code>/g)) for (const line of stripHtml(m[1]).split(/\s{2,}|\n/)) {
    if (/^(kubectl|docker|helm|kustomize|kubeadm|etcdctl|etcdutl|crictl|kind|cosign|syft|trivy|grype)\s/.test(line.trim())) search.push({ t: 'command', id: c.id + ':' + search.length, title: line.trim().slice(0, 120), text: c.title, route: `#/reference/cheatsheets/${c.id}` });
  }
}
for (const [id, p] of Object.entries(pages)) search.push({ t: 'page', id, title: p.title, text: stripHtml(p.intro || '').slice(0, 300), route: `#/reference/page/${id}` });

// ------------------------------------------------------------------ assemble
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const COURSE = {
  meta: { ...course.meta, version: pkg.version, builtAt: new Date().toISOString(), release },
  paces: course.paces, phases: course.phases, modules, lessons, labs, questions, flashcards, sessions, reviews, checkpoints,
  interview, glossary, cheatsheets, pages, projects, exams, drills, widgets, versions: all.versions, files, search, domains: DOMAINS,
};
const json = JSON.stringify(COURSE).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const listDir = (d, ext) => (existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(ext)).sort().map((f) => join(d, f)) : []);
const css = listDir(join(ROOT, 'src', 'styles'), '.css').map((f) => `/* ${relative(ROOT, f)} */\n` + readFileSync(f, 'utf8')).join('\n');
const vendor = listDir(join(ROOT, 'src', 'vendor'), '.js').map((f) => `/* ${relative(ROOT, f)} */\n` + readFileSync(f, 'utf8')).join('\n');
const appJs = listDir(join(ROOT, 'src', 'app'), '.js').map((f) => `/* ===== ${relative(ROOT, f)} ===== */\n` + readFileSync(f, 'utf8')).join('\n');
let js = vendor + '\n' + appJs;
js = js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const hash = createHash('sha256').update(js, 'utf8').digest('base64');
const csp = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; media-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; base-uri 'none'; form-action 'none'`;
const template = readFileSync(join(ROOT, 'src', 'template.html'), 'utf8');
for (const ph of ['<!--CSP-->', '/*STYLES*/', '<!--DATA-->', '/*SCRIPTS*/']) if (!template.includes(ph)) throw new Error(`template.html is missing ${ph}`);
const html = template
  .replace('<!--CSP-->', () => `<meta http-equiv="Content-Security-Policy" content="${csp}">`)
  .replace('/*STYLES*/', () => css)
  .replace('<!--DATA-->', () => `<script type="application/json" id="course-data">${json}</script>`)
  .replace('/*SCRIPTS*/', () => js);
writeFileSync(OUT, html);

const kb = (n) => (n / 1024).toFixed(0) + ' KB';
const size = Buffer.byteLength(html);
for (const w of warnings.slice(0, 40)) console.log('warn: ' + w);
if (warnings.length > 40) console.log(`warn: … and ${warnings.length - 40} more`);
console.log(`Built docker-kubernetes-course.html: ${kb(size)} (data ${kb(Buffer.byteLength(json))}, lab files ${kb(fileBytes)}, css ${kb(Buffer.byteLength(css))}, js ${kb(Buffer.byteLength(js))}); ${Object.keys(lessons).length} lessons, ${Object.keys(questions).length} questions, ${interviewQs.length} interview questions, ${sessions.length} sessions.`);
if (size > 8 * 1024 * 1024) { console.error('ERROR: output exceeds 8 MB'); process.exit(1); }
if (release && v.errs.length) { console.error(`Release build failed: ${v.errs.length} errors.`); process.exit(1); }
