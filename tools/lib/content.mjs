// Load and validate all course content. Used by tools/validate.mjs and tools/build.mjs.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { validateDiagram } from './diagram.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CONTENT = join(ROOT, 'src', 'content');

export const DOMAINS = {
  'CKA-TS': { exam: 'CKA', name: 'Troubleshooting', weight: 30 },
  'CKA-ARCH': { exam: 'CKA', name: 'Cluster Architecture, Installation and Configuration', weight: 25 },
  'CKA-NET': { exam: 'CKA', name: 'Services and Networking', weight: 20 },
  'CKA-WS': { exam: 'CKA', name: 'Workloads and Scheduling', weight: 15 },
  'CKA-STO': { exam: 'CKA', name: 'Storage', weight: 10 },
  'CKAD-ENV': { exam: 'CKAD', name: 'Application Environment, Configuration and Security', weight: 25 },
  'CKAD-BUILD': { exam: 'CKAD', name: 'Application Design and Build', weight: 20 },
  'CKAD-DEPLOY': { exam: 'CKAD', name: 'Application Deployment', weight: 20 },
  'CKAD-NET': { exam: 'CKAD', name: 'Services and Networking', weight: 20 },
  'CKAD-OBS': { exam: 'CKAD', name: 'Application Observability and Maintenance', weight: 15 },
};
export const RUN_ENVS = ['kwok', 'tools', 'kind', 'docker', 'host', 'kubeadm', 'none'];
export const LOCAL_ENVS = ['kwok', 'tools'];
export const CI_ENVS = ['kind', 'docker', 'host', 'kubeadm'];

const readYaml = (p) => {
  try {
    return YAML.parse(readFileSync(p, 'utf8'), { prettyErrors: true, uniqueKeys: true, maxAliasCount: 200 });
  } catch (e) {
    throw new Error(`YAML error in ${p.replace(ROOT + '/', '')}: ${e.message}`);
  }
};
// One broken file must not stop everyone else's build: errors are collected in loadErrors.
const loadErrors = [];
const safeYaml = (p) => { try { return readYaml(p); } catch (e) { loadErrors.push({ file: p.replace(ROOT + '/', ''), msg: e.message }); return null; } };
const optYaml = (p) => (existsSync(p) ? safeYaml(p) : null);

export function loadAll() {
  loadErrors.length = 0;
  const course = readYaml(join(CONTENT, 'course.yaml'));
  const modules = {};
  const mdir = join(CONTENT, 'modules');
  if (existsSync(mdir)) {
    for (const f of readdirSync(mdir).filter((f) => /^m\d\d\.yaml$/.test(f)).sort()) {
      const m = safeYaml(join(mdir, f));
      if (m) modules[basename(f, '.yaml')] = m;
    }
  }
  const dirYaml = (d) => {
    const p = join(CONTENT, d);
    if (!existsSync(p)) return {};
    const out = {};
    for (const f of readdirSync(p).filter((f) => f.endsWith('.yaml')).sort()) { const y = safeYaml(join(p, f)); if (y) out[basename(f, '.yaml')] = y; }
    return out;
  };
  return {
    loadErrors: loadErrors.slice(),
    course,
    modules,
    versions: optYaml(join(CONTENT, 'versions.yaml')),
    checkpoints: { checkpoints: Object.values(dirYaml('checkpoints')).filter(Boolean) },
    glossary: optYaml(join(CONTENT, 'glossary.yaml')),
    cheatsheets: optYaml(join(CONTENT, 'cheatsheets.yaml')),
    projects: optYaml(join(CONTENT, 'projects.yaml')),
    exams: optYaml(join(CONTENT, 'exams.yaml')),
    drills: optYaml(join(CONTENT, 'drills.yaml')),
    interview: dirYaml('interview'),
    pages: dirYaml('pages'),
    widgets: dirYaml('widgets'),
  };
}

// --------------------------------------------------------------- sessions
export function planItems(course) {
  // Flatten module plans into sessions.
  const sessions = [];
  for (const [mid, m] of Object.entries(course.modules)) {
    for (const item of m.plan) {
      const ids = Array.isArray(item) ? item : [item];
      const kind = ids[0].startsWith('lab') ? 'lab' : /^l\d/.test(ids[0]) ? 'lesson' : ids[0].startsWith('rev') ? 'review' : ids[0].startsWith('cp') ? 'checkpoint' : 'unknown';
      sessions.push({ module: mid, kind, refs: ids, paired: ids.length > 1 });
    }
  }
  return sessions.map((s, i) => ({ ...s, n: i + 1, id: 's' + String(i + 1).padStart(2, '0') }));
}

// --------------------------------------------------------------- validation
const BANNED = [/\bTODO\b/, /\bTBD\b/, /\bFIXME\b/, /\bXXX\b/, /lorem ipsum/i, /coming soon/i, /\bplaceholder text\b/i];

function walkStrings(obj, path, fn) {
  if (typeof obj === 'string') fn(obj, path);
  else if (Array.isArray(obj)) obj.forEach((v, i) => walkStrings(v, `${path}[${i}]`, fn));
  else if (obj && typeof obj === 'object') for (const [k, v] of Object.entries(obj)) walkStrings(v, path ? `${path}.${k}` : k, fn);
}

const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const sentences = (s) => (String(s || '').replace(/`[^`]*`/g, 'x').replace(/\b(e\.g|i\.e|etc|vs)\./g, '$1').match(/[^.!?]+[.!?]+(\s|$)/g) || []).length;
const isUrl = (u) => /^https:\/\/[^\s]+$/.test(String(u || ''));

export function validateQuestion(q, where, errs, warn, ctx) {
  const e = (m) => errs.push(`${where} ${q && q.id ? q.id : ''}: ${m}`);
  if (!q || typeof q !== 'object') return e('not an object');
  if (!q.id) e('id missing');
  if (ctx && ctx.ids) { if (ctx.ids.has(q.id)) e(`duplicate id ${q.id}`); ctx.ids.add(q.id); }
  if (!q.q && !q.prompt) e('question text (q) missing');
  if (ctx && ctx.lessonIds && q.topic && !ctx.lessonIds.has(q.topic)) e(`topic ${q.topic} is not a lesson id`);
  switch (q.type) {
    case 'single':
    case 'predict':
    case 'choose':
    case 'multi': {
      if (!Array.isArray(q.options) || q.options.length < 2) return e('needs 2+ options');
      const c = q.options.filter((o) => o.correct === true).length;
      if (q.type !== 'multi' && c !== 1) e(`needs exactly one correct option (has ${c})`);
      if (q.type === 'multi' && c < 2) e('multi needs two or more correct options');
      q.options.forEach((o, i) => {
        if (!o.text) e(`option ${i + 1} has no text`);
        if (!o.why || String(o.why).trim().length < 8) e(`option ${i + 1} ("${String(o.text || '').slice(0, 30)}") lacks an explanation (why)`);
        if (typeof o.correct !== 'boolean') e(`option ${i + 1}: correct must be true or false`);
      });
      break;
    }
    case 'order':
      if (!Array.isArray(q.items) || q.items.length < 3) e('order needs 3+ items');
      if (!q.explain) e('order needs explain');
      break;
    case 'match':
      if (!Array.isArray(q.pairs) || q.pairs.length < 3) e('match needs 3+ pairs');
      else q.pairs.forEach((p, i) => { if (!Array.isArray(p) || p.length !== 2 || !p[0] || !p[1]) e(`pair ${i + 1} must be [left, right]`); });
      if (!q.explain) e('match needs explain');
      break;
    case 'text':
      if (!Array.isArray(q.answers) || !q.answers.length) e('text needs answers');
      if (!q.explain) e('text needs explain');
      break;
    default:
      e(`unknown question type ${q.type}`);
  }
}

function validateTry(t, where, errs, warn, ctx) {
  const e = (m) => errs.push(`${where} ${t && t.id ? t.id : ''}: ${m}`);
  if (!t.id) e('id missing');
  if (ctx.ids.has(t.id)) e(`duplicate id ${t.id}`);
  ctx.ids.add(t.id);
  if (!t.prompt) e('prompt missing');
  switch (t.type) {
    case 'predict':
    case 'choose':
      validateQuestion({ ...t, q: t.prompt, type: t.type }, where, errs, warn, null);
      break;
    case 'fill': {
      const blanks = (String(t.prompt).match(/___/g) || []).length;
      if (!blanks) e('fill prompt needs ___ blanks');
      if (!Array.isArray(t.blanks) || t.blanks.length !== blanks) e(`fill needs ${blanks} entries in blanks (has ${(t.blanks || []).length})`);
      if (!t.explain) e('fill needs explain');
      break;
    }
    case 'command':
      if (!Array.isArray(t.answers) || !t.answers.length) e('command needs answers');
      if (!t.model) e('command needs model');
      if (!t.explain) e('command needs explain');
      break;
    case 'order':
      if (!Array.isArray(t.items) || t.items.length < 3) e('order needs 3+ items');
      if (!t.explain) e('order needs explain');
      break;
    case 'yaml':
      if (!t.starter) e('yaml needs starter');
      if (!Array.isArray(t.checks) || !t.checks.length) e('yaml needs checks');
      for (const c of t.checks || []) {
        if (!c.path || !c.op) e('each check needs path and op');
        if (!['equals', 'exists', 'absent', 'matches', 'contains', 'gte', 'lte'].includes(c.op)) e(`bad check op ${c.op}`);
      }
      if (!t.model) e('yaml needs model');
      if (!t.explain) e('yaml needs explain');
      break;
    case 'fixbug':
      if (!t.model) e('fixbug needs model');
      if (!Array.isArray(t.selfCheck) || t.selfCheck.length < 2) e('fixbug needs 2+ selfCheck items');
      break;
    default:
      e(`unknown try-it type ${t.type}`);
  }
}

function validateExample(ex, where, errs, warn) {
  const e = (m) => errs.push(`${where} example: ${m}`);
  if (!ex || typeof ex !== 'object') return e('missing');
  if (!Array.isArray(ex.tabs) || !ex.tabs.length) return e('needs tabs (1+)');
  if (ex.tabs.length > 1) ex.tabs.forEach((t, i) => { if (!t.label) e(`tab ${i + 1} needs a label`); });
  ex.tabs.forEach((t, i) => {
    if (!RUN_ENVS.includes(t.run)) e(`tab ${i + 1}: run must be one of ${RUN_ENVS.join(', ')}`);
    if (!Array.isArray(t.steps) || !t.steps.length) e(`tab ${i + 1}: needs steps`);
    for (const [j, s] of (t.steps || []).entries()) {
      if (!s.cmd) e(`tab ${i + 1} step ${j + 1}: cmd missing`);
      if (t.run === 'none' && s.out == null) e(`tab ${i + 1} step ${j + 1}: run: none needs out (illustrative output)`);
      if (t.run !== 'none' && s.out != null) e(`tab ${i + 1} step ${j + 1}: do not paste out for run: ${t.run}; the runner records it`);
    }
    for (const f of t.files || []) if (!f.path || f.content == null) e(`tab ${i + 1}: each file needs path and content`);
    if (t.nodes && t.run !== 'kwok') e(`tab ${i + 1}: nodes only applies to run: kwok`);
    if ((t.audit || t.metrics) && t.run !== 'kwok') e(`tab ${i + 1}: audit and metrics only apply to run: kwok`);
  });
}

function validateLesson(l, where, errs, warn, ctx) {
  const e = (m) => errs.push(`${where}: ${m}`);
  const w = (m) => warn.push(`${where}: ${m}`);
  const req = ['id', 'n', 'title', 'minutes', 'label', 'simple', 'analogy', 'analogyLimit', 'how', 'example', 'tryIt', 'mistakes', 'production', 'deeper', 'interview', 'recall', 'flashcards', 'quick', 'refs'];
  for (const k of req) if (l[k] == null || l[k] === '' || (Array.isArray(l[k]) && !l[k].length)) e(`missing ${k}`);
  if (![30, 60].includes(l.minutes)) e('minutes must be 30 or 60');
  if (!['Core', 'High priority', 'Good to know'].includes(l.label)) e('label must be Core, High priority or Good to know');
  for (const p of l.prereqs || []) if (!ctx.allLessonIds.has(p)) e(`prereq ${p} is not a lesson id`);
  for (const d of l.domains || []) if (!DOMAINS[d]) e(`unknown domain ${d}`);
  const sc = sentences(l.simple);
  if (sc && (sc < 2 || sc > 4)) w(`simple has ${sc} sentences (2–4 expected)`);
  if (sentences(l.analogyLimit) > 2) w('analogyLimit should be one sentence');
  const refsInHow = [...String(l.how || '').matchAll(/\{\{diagram:([^}]+)\}\}/g)].map((m) => m[1]);
  const dids = new Set((l.diagrams || []).map((d) => d.id));
  for (const r of refsInHow) if (!dids.has(r)) e(`how references unknown diagram ${r}`);
  for (const d of l.diagrams || []) {
    if (ctx.diagramIds.has(d.id)) e(`duplicate diagram id ${d.id}`);
    ctx.diagramIds.add(d.id);
    if (!refsInHow.includes(d.id)) e(`diagram ${d.id} is never placed in how ({{diagram:${d.id}}})`);
    errs.push(...validateDiagram(d, where));
  }
  if (l.example) validateExample(l.example, where, errs, warn);
  if (Array.isArray(l.tryIt)) {
    if (l.tryIt.length > 4) e('tryIt: at most 4 tasks');
    l.tryIt.forEach((t) => validateTry(t, `${where} tryIt`, errs, warn, ctx));
  }
  if (Array.isArray(l.mistakes)) {
    if (l.mistakes.length < 3 || l.mistakes.length > 6) e(`mistakes: 3–6 expected (has ${l.mistakes.length})`);
    l.mistakes.forEach((m, i) => { if (!m.mistake || !m.fix) e(`mistake ${i + 1} needs mistake and fix`); });
  }
  if (l.interview) {
    const wc = words(l.interview.answer);
    if (wc < 60 || wc > 160) w(`interview answer is ${wc} words (80–130 fits 30–45 seconds)`);
    if (!Array.isArray(l.interview.followUps) || l.interview.followUps.length !== 2) e('interview.followUps must have exactly 2 items');
    else l.interview.followUps.forEach((f, i) => { if (!f.q || !f.a) e(`followUp ${i + 1} needs q and a`); });
  }
  if (Array.isArray(l.flashcards)) {
    if (l.flashcards.length < 2 || l.flashcards.length > 4) e(`flashcards: 2–4 expected (has ${l.flashcards.length})`);
    l.flashcards.forEach((f, i) => { if (!f.q || !f.a) e(`flashcard ${i + 1} needs q and a`); });
  }
  if (Array.isArray(l.quick)) {
    if (l.quick.length !== 3) e(`quick: exactly 3 questions expected (has ${l.quick.length})`);
    l.quick.forEach((q) => validateQuestion(q, `${where} quick`, errs, warn, ctx));
  }
  if (Array.isArray(l.refs)) {
    if (l.refs.length < 1 || l.refs.length > 3) e(`refs: 1–3 expected (has ${l.refs.length})`);
    l.refs.forEach((r, i) => { if (!r.title || !isUrl(r.url)) e(`ref ${i + 1} needs title and an https url`); });
  }
}

function validateLab(lab, where, errs, warn) {
  const e = (m) => errs.push(`${where}: ${m}`);
  for (const k of ['id', 'title', 'minutes', 'folder', 'env', 'goal', 'done', 'peakMemory', 'setup', 'steps', 'verify', 'failures', 'cleanup', 'reflection']) if (lab[k] == null || lab[k] === '') e(`missing ${k}`);
  if (!['kind', 'docker', 'host', 'kubeadm'].includes(lab.env)) e('env must be kind, docker, host or kubeadm');
  if (Array.isArray(lab.steps) && (lab.steps.length < 4 || lab.steps.length > 12)) e(`steps: 4–12 expected (has ${lab.steps.length})`);
  (lab.steps || []).forEach((s, i) => { if (!s.title || !s.body) e(`step ${i + 1} needs title and body`); });
  if (!Array.isArray(lab.failures) || lab.failures.length !== 3) e('failures: exactly 3 expected');
  else lab.failures.forEach((f, i) => { if (!f.symptom || !f.fix) e(`failure ${i + 1} needs symptom and fix`); });
  if (lab.folder) {
    const dir = join(ROOT, lab.folder);
    if (!existsSync(dir)) e(`folder ${lab.folder} does not exist`);
    else {
      const need = ['README.md', 'verify.sh', 'verify.ps1', 'expected-output.txt', 'cleanup.sh', 'starter', 'solution'];
      if (lab.env === 'kind') need.push('kind-config.yaml');
      for (const f of need) if (!existsSync(join(dir, f))) e(`${lab.folder}/${f} is missing`);
    }
  }
}

export function validateAll(all, { only } = {}) {
  const errs = [];
  const warn = [];
  const { course, modules } = all;
  for (const le of all.loadErrors || []) if (!only || le.file.includes(`/${only}.yaml`)) errs.push(`${le.file}: ${le.msg}`); else warn.push(`${le.file} has a YAML error (owned by someone else)`);
  const plan = planItems(course);
  const allLessonIds = new Set(plan.filter((s) => s.kind === 'lesson').flatMap((s) => s.refs));
  const ctx = { ids: new Set(), lessonIds: allLessonIds, allLessonIds, diagramIds: new Set() };

  // course-level checks
  const counts = { lessons: 0, lessonSessions: 0, labs: 0, reviews: 0, checkpoints: 0 };
  for (const s of plan) {
    if (s.kind === 'lesson') { counts.lessonSessions++; counts.lessons += s.refs.length; }
    else if (s.kind === 'lab') counts.labs++;
    else if (s.kind === 'review') counts.reviews++;
    else if (s.kind === 'checkpoint') counts.checkpoints++;
    else errs.push(`course.yaml: unknown plan item ${s.refs.join(',')}`);
  }
  const meta = course.meta;
  if (plan.length !== meta.sessions) errs.push(`course.yaml: plan has ${plan.length} sessions, meta says ${meta.sessions}`);
  for (const k of Object.keys(counts)) if (counts[k] !== meta[k]) errs.push(`course.yaml: ${k} = ${counts[k]}, meta says ${meta[k]}`);
  for (const [mid, m] of Object.entries(course.modules)) {
    const n = plan.filter((s) => s.module === mid).length;
    if (n !== m.sessions) errs.push(`course.yaml ${mid}: plan has ${n} sessions, module says ${m.sessions}`);
  }

  // modules
  let minutes = 0;
  for (const [mid, cm] of Object.entries(course.modules)) {
    if (only && only !== mid) continue;
    const m = modules[mid];
    const where = `modules/${mid}.yaml`;
    if (!m) { (only ? errs : warn).push(`${where}: not written yet`); continue; }
    if (m.id !== mid) errs.push(`${where}: id must be ${mid}`);
    if (m.title !== cm.title) errs.push(`${where}: title must be "${cm.title}"`);
    if (!m.intro) errs.push(`${where}: intro missing`);
    if (!Array.isArray(m.objectives) || m.objectives.length < 4 || m.objectives.length > 7) errs.push(`${where}: objectives 4–7 expected`);
    const planLessons = cm.plan.flat().filter((x) => x.startsWith('l') && !x.startsWith('lab'));
    const planLabs = cm.plan.flat().filter((x) => x.startsWith('lab'));
    const ls = m.lessons || [];
    const got = ls.map((l) => l.id);
    if (JSON.stringify(got) !== JSON.stringify(planLessons)) errs.push(`${where}: lessons must be ${planLessons.join(', ')} in order (got ${got.join(', ') || 'none'})`);
    const pairedIds = new Set(cm.plan.filter(Array.isArray).flat());
    for (const l of ls) {
      validateLesson(l, `${where} ${l.id}`, errs, warn, ctx);
      const expect = pairedIds.has(l.id) ? 30 : 60;
      if (l.minutes !== expect) errs.push(`${where} ${l.id}: minutes must be ${expect} (it is ${pairedIds.has(l.id) ? 'paired with another 30-minute lesson' : 'a full session'})`);
    }
    const labIds = (m.labs || []).map((x) => x.id);
    if (JSON.stringify(labIds) !== JSON.stringify(planLabs)) errs.push(`${where}: labs must be ${planLabs.join(', ')} (got ${labIds.join(', ') || 'none'})`);
    for (const lab of m.labs || []) validateLab(lab, `${where} ${lab.id}`, errs, warn);
    if (!Array.isArray(m.quiz) || m.quiz.length < 10 || m.quiz.length > 15) errs.push(`${where}: quiz needs 10–15 questions (has ${(m.quiz || []).length})`);
    else {
      m.quiz.forEach((q) => validateQuestion(q, `${where} quiz`, errs, warn, ctx));
      const types = new Set(m.quiz.map((q) => q.type));
      if ([...types].filter((t) => t !== 'single').length < 2) errs.push(`${where}: quiz needs at least two non-single question types`);
    }
    if (!m.summary) errs.push(`${where}: summary missing`);
    if (!m.cheatsheet) errs.push(`${where}: cheatsheet missing`);
    if (!Array.isArray(m.refs) || m.refs.length < 2 || m.refs.length > 5) errs.push(`${where}: refs 2–5 expected`);
    else m.refs.forEach((r, i) => { if (!r.title || !isUrl(r.url)) errs.push(`${where}: ref ${i + 1} needs title and https url`); });
    // placeholder scan
    walkStrings(m, '', (s, p) => {
      for (const re of BANNED) if (re.test(s)) errs.push(`${where} ${p}: placeholder text matches ${re}`);
      if (/^\s*(\.\.\.|…)\s*$/.test(s)) errs.push(`${where} ${p}: "..." is not content`);
    });
    // ingress-nginx annotations only in legacy callouts
    walkStrings(m, '', (s, p) => {
      if (s.includes('nginx.ingress.kubernetes.io/') && !/\[!LEGACY\]|Legacy, for migration/.test(s)) errs.push(`${where} ${p}: ingress-nginx annotations must sit inside a "Legacy, for migration" callout ([!LEGACY])`);
    });
  }
  for (const s of plan) {
    const cm = course.modules[s.module];
    if (s.kind === 'lesson') minutes += 60;
    else if (s.kind === 'lab') {
      const lab = (modules[s.module]?.labs || []).find((x) => x.id === s.refs[0]);
      minutes += lab?.minutes ?? 60;
    } else if (s.kind === 'review') minutes += course.reviews[s.refs[0]].minutes;
    else if (s.kind === 'checkpoint') minutes += course.checkpoints[s.refs[0]].minutes;
    void cm;
  }
  if (!only && minutes !== meta.totalMinutes) errs.push(`course.yaml: session minutes add up to ${minutes}, meta.totalMinutes says ${meta.totalMinutes}`);
  return { errs, warn, plan, minutes, ctx };
}

// Collect YAML manifests from md fields and example files, for kubeconform.
export function collectManifests(all) {
  const out = [];
  const grab = (s, where) => {
    for (const m of String(s).matchAll(/```ya?ml\n([\s\S]*?)```/g)) {
      const body = m[1];
      if (/^\s*apiVersion:/m.test(body.split('\n')[0]) || /^apiVersion:/.test(body.trimStart())) {
        if (/^#\s*not-a-manifest/.test(body.trimStart())) continue;
        out.push({ where, body });
      }
    }
  };
  for (const [mid, m] of Object.entries(all.modules)) {
    walkStrings(m, mid, (s, p) => { if (s.includes('```')) grab(s, p); });
    for (const l of m.lessons || []) for (const [i, t] of (l.example?.tabs || []).entries()) for (const f of t.files || []) {
      if (/\.ya?ml$/.test(f.path) && /^\s*apiVersion:/m.test(f.content) && !/^#\s*not-a-manifest/.test(f.content.trimStart()) && !/kind:\s*(Cluster|Config|KwokctlConfiguration|InitConfiguration|ClusterConfiguration|KubeletConfiguration|JoinConfiguration|Kustomization|Policy|AdmissionConfiguration|EncryptionConfiguration|AuthenticationConfiguration|KubeProxyConfiguration)\b/.test(f.content) && !/^\s*name:\s*.+\n\s*version:/m.test(f.content)) out.push({ where: `${l.id} tab ${i + 1} ${f.path}`, body: f.content });
    }
  }
  return out;
}

export function lessonIndex(all) {
  const idx = {};
  for (const m of Object.values(all.modules)) for (const l of m.lessons || []) idx[l.id] = l;
  return idx;
}

export function fileExists(p) { try { return statSync(p).isFile(); } catch { return false; } }
