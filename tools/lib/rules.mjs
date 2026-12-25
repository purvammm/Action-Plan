// Validation rules for the course content (docs/AUTHORING.md §13, BRIEF B9 and A13).
// Each check adds issues { level: "error"|"warn", file, id, field, msg, rule } through the context.
// Course-shape numbers (90 sessions, phase sizes, bank counts, the machine-coding table) come from the
// profile, so the tests' fixture course can use its own small numbers (tests/fixtures/content/validator-profile.yaml).
import fs from 'node:fs';
import path from 'node:path';
import { exampleLayout } from './content.mjs';
import { wordCount } from './text.mjs';

export const DEFAULT_PROFILE = {
  sessions: 90,
  sessionMinutes: 60,
  phases: [18, 36, 18, 18],
  modules: 10,
  moduleSessions: 9,
  sessionKinds: { lesson: 38, walkthrough: 23, mc: 9, lab: 10, review: 6, checkpoint: 4 },
  pageKinds: { concept: 44, walkthrough: 23, mc: 11 },
  paces: { light: 6, standard: 9, intensive: 14 },
  assist: { m01: 'worked', m02: 'worked', m03: 'worked', m04: 'worked', m05: 'worked', m06: 'worked', m07: 'partial', m08: 'independent' },
  relies: { m09: 2 },
  // AUTHORING §5. concurrency: the syllabus line asks for thread safety, so how.concurrency is required.
  mc: {
    mc01: { lesson: 'm09-l7', dir: 'labs/mc/01-lru-cache', concurrency: true },
    mc02: { lesson: 'm09-l8', dir: 'labs/mc/02-rate-limiter', concurrency: true },
    mc03: { lesson: 'm09-l9', dir: 'labs/mc/03-parking-lot', concurrency: true },
    mc04: { lesson: 'm10-l1', dir: 'labs/mc/04-logging-framework', concurrency: true },
    mc05: { lesson: 'm10-l2', dir: 'labs/mc/05-vending-machine', concurrency: false },
    mc06: { lesson: 'm10-l3', dir: 'labs/mc/06-snake-and-ladder', concurrency: false },
    mc07: { lesson: 'm10-l4', dir: 'labs/mc/07-elevator', concurrency: true },
    mc08: { lesson: 'm10-l5', dir: 'labs/mc/08-expense-sharing', concurrency: true },
    mc09: { lesson: 'm10-l6', dir: 'labs/mc/09-movie-booking', concurrency: true },
    mc10: { lesson: 'm10-l7', dir: 'labs/mc/10-kv-store-ttl', concurrency: true },
    mc11: { lesson: 'm10-l8', dir: 'labs/mc/11-cab-booking', concurrency: true },
  },
  mcStarterTests: ['mc01', 'mc02', 'mc03', 'mc04', 'mc05'],
  bank: {
    categories: { method: 15, networks: 20, caching: 18, databases: 25, consistency: 20, blocks: 12, reliability: 12, case: 22, oop: 18, concurrency: 10, behavioural: 8 },
    total: 180,
    must: 34,
  },
  prompts: 30,
  drills: 10,
  glossary: 120,
  projects: ['p1', 'p2', 'p3', 'p4'],
  interview: ['formats', 'hldRubric', 'mcRubric', 'behavioural', 'companies'],
  words: true,
};

export const LABELS = ['Core', 'High priority', 'Good to know'];
export const PAGE_KINDS = ['concept', 'walkthrough', 'mc'];
export const SESSION_KINDS = ['lesson', 'walkthrough', 'mc', 'lab', 'review', 'checkpoint'];
export const SESSION_PAGE_KIND = { lesson: 'concept', walkthrough: 'walkthrough', mc: 'mc' };
export const Q_TYPES = ['single', 'multi', 'order', 'match', 'text', 'number', 'estimate', 'open', 'design', 'code'];
export const TASKS = ['predict', 'fill', 'fixbug', 'order', 'command', 'choose'];
export const DIFFICULTY = ['easy', 'medium', 'hard'];
export const RUBRIC_DIMS = ['requirements', 'estimation', 'api', 'hld', 'deepdives', 'tradeoffs', 'reliability', 'communication'];
export const ASSIST = ['worked', 'partial', 'independent'];
export const TAB_LANGS = ['java', 'sql', 'bash', 'powershell', 'yaml', 'json', 'http', 'properties', 'lua', 'text', 'console', 'xml'];
export const NEEDS = ['postgres', 'valkey', 'kafka', 'haproxy', 'network'];
export const COMPARE = ['exact', 'digits', 'none'];
export const BANK_TYPES = ['concept', 'estimation', 'design', 'lld', 'behavioural'];
export const LEVELS = ['SDE-1', 'SDE-2', 'senior'];
export const FREQUENCY = ['high', 'medium', 'low'];
export const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Anatomy order (BRIEF B4, AUTHORING §3–§5): the app shows the parts in this order.
const ORDER = ['simple', 'analogy', 'how', 'example', 'tryit', 'mistakes', 'production', 'deeper', 'interview', 'recall', 'quick', 'references'];

// ---------------------------------------------------------------- helpers
export const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
export const str = (v) => typeof v === 'string' && v.trim() !== '';
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const plural = (n, w, p = `${w}s`) => `${n} ${n === 1 ? w : p}`;
const list = (a) => a.map((x) => `"${x}"`).join(', ');
const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'a list' : typeof v === 'object' ? 'a mapping' : typeof v === 'string' ? 'a string' : typeof v);

export function createContext(loaded, { dev = false, profile = {}, only = null } = {}) {
  const P = mergeProfile(DEFAULT_PROFILE, profile);
  const raw = loaded.raw;
  const course = raw.course || {};
  const root = loaded.root || raw.root;
  const issues = [];
  const add = (level, file, id, field, msg, rule) => issues.push({ level, file: file || '', id: id || '', field: field || '', msg: field ? `${field}: ${msg}` : msg, rule: rule || 'content' });
  const outline = new Map();
  const modulesById = new Map();
  for (const m of Array.isArray(course.modules) ? course.modules : []) {
    if (!isObj(m) || !m.id) continue;
    modulesById.set(m.id, m);
    for (const l of Array.isArray(m.lessons) ? m.lessons : []) if (isObj(l) && l.id) outline.set(l.id, { ...l, module: m.id, moduleNum: m.num, modulePhase: m.phase });
  }
  const pageIds = new Map();   // content ids sessions may point at → kind
  for (const [id, l] of outline) pageIds.set(id, l.kind);
  for (const m of modulesById.values()) for (const k of ['lab', 'review', 'checkpoint']) if (m[k]) pageIds.set(m[k], k);
  const exists = (rel) => { try { fs.accessSync(path.join(root, rel)); return true; } catch { return false; } };
  const isDir = (rel) => { try { return fs.statSync(path.join(root, rel)).isDirectory(); } catch { return false; } };
  const ctx = {
    dev, P, loaded, raw, course, root, issues, outline, modulesById, pageIds, only, exists, isDir,
    C: loaded.courseWithFiles || loaded.course,
    error: (file, id, field, msg, rule) => add('error', file, id, field, msg, rule),
    warn: (file, id, field, msg, rule) => add('warn', file, id, field, msg, rule),
    // Content that is not written yet: a warning in --dev, an error in full builds.
    missing: (file, id, field, msg, rule = 'missing') => add(dev ? 'warn' : 'error', file, id, field, msg, rule),
    bankLevel: dev ? 'warn' : 'error',
    add,
    pageFile: (id) => {
      if (raw.pages[id]) return raw.pages[id].file;
      const l = outline.get(id);
      if (l) return `src/content/${l.module}/l${String(id).split('-l')[1]}.yaml`;
      for (const m of modulesById.values()) for (const k of ['lab', 'review', 'checkpoint']) if (m[k] === id) return `src/content/${m.id}/${k}.yaml`;
      return '';
    },
    wants: (file, id) => !only || matchesOnly(only, { file, id }, ctx),
  };
  return ctx;
}

/** Profile overrides replace top-level keys; `bank` merges one level (its categories are replaced as a whole). */
export function mergeProfile(base, over) {
  const out = { ...base };
  for (const [k, v] of Object.entries(over || {})) out[k] = k === 'bank' && isObj(v) ? { ...base.bank, ...v } : v;
  return out;
}

/** --only matching: an exact id, an id prefix (`m03` → `m03-l4`, `m03-l4` → `m03-l4-hld`), or a file path substring. */
export function matchesOnly(only, issue, ctx) {
  if (!only) return true;
  const id = String(issue.id || '');
  const file = String(issue.file || '');
  if (id && (id === only || id.startsWith(`${only}-`) || id.startsWith(`${only}#`))) return true;
  if (file && file.includes(only)) return true;
  const pf = ctx && ctx.pageFile ? ctx.pageFile(only) : '';
  if (pf && file === pf) return true;
  if (/^m\d{2}$/.test(only) && file.startsWith(`src/content/${only}/`)) return true;
  if (file === `generated/examples/${only}.json`) return true;
  return false;
}


// Known fields per object (AUTHORING §3–§11). Anything else is ignored by the build, so it is reported.
export const KNOWN = {
  page: ['id', 'num', 'kind', 'title', 'minutes', 'label', 'prereqs', 'topics', 'notesPrompt', 'simple', 'analogy', 'tryit', 'mistakes', 'production', 'deeper', 'interview', 'recall', 'quick', 'references', 'diagrams', 'presets'],
  concept: ['how', 'example', 'design'],
  walkthrough: ['assist', 'prompt', 'design', 'example', 'continues', 'how'],
  mc: ['mc', 'how', 'example'],
  design: ['requirements', 'estimates', 'api', 'data', 'diagram', 'flow', 'deepdives', 'failures', 'tradeoffs', 'levels', 'rubric'],
  mcHow: ['requirements', 'entities', 'diagrams', 'patterns', 'concurrency'],
  mcMeta: ['problem', 'dir', 'timebox'],
  conceptExample: ['intro', 'tabs', 'after'],
  walkExample: ['sde2', 'senior', 'intro', 'tabs', 'after'],
  mcExample: ['intro', 'files', 'run', 'after'],
  tab: ['id', 'label', 'lang', 'source', 'code', 'run', 'commands', 'highlight', 'note', 'status', 'usedBy'],
  run: ['cmd', 'cwd', 'needs', 'compare', 'timeout', 'expectExit', 'file'],
  estimates: ['inputs', 'preset', 'expect', 'discussion'],
  lab: ['id', 'module', 'title', 'minutes', 'dir', 'goal', 'memory', 'setup', 'steps', 'expected', 'verify', 'done', 'failures', 'cleanup', 'reflection', 'files', 'evidence', 'diagrams', 'presets', 'tryit', 'intro'],
  module: ['id', 'num', 'title', 'short', 'phase', 'intro', 'objectives', 'quiz', 'summary', 'cheatsheets', 'references', 'relies', 'diagrams', 'presets'],
  review: ['id', 'module', 'title', 'minutes', 'intro', 'quiz', 'weakest', 'miniround', 'diagrams', 'presets'],
  checkpoint: ['id', 'phase', 'module', 'title', 'minutes', 'intro', 'test', 'practical', 'diagrams', 'presets'],
  round: ['title', 'prompt', 'minutes', 'checklist', 'model', 'rubric'],
};

function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Warns about fields the build does not read, with the closest known name. */
export function unknownFields(ctx, obj, known, { file, id, base = '', section = '' }) {
  if (!isObj(obj)) return;
  for (const k of Object.keys(obj)) {
    if (known.includes(k)) continue;
    const best = known.map((x) => [x, editDistance(k.toLowerCase(), x.toLowerCase())]).sort((a, b) => a[1] - b[1])[0];
    const hint = best && best[1] <= Math.max(2, Math.floor(k.length / 3)) ? ` (did you mean ${best[0]}?)` : '';
    ctx.warn(file, id, base ? `${base}.${k}` : k, `unknown field${hint}; the build ignores it${section ? ` (${section} lists the fields)` : ''}`, 'fields');
  }
}

// ---------------------------------------------------------------- files
export function checkFiles(ctx) {
  const { raw, root } = ctx;
  const dir = path.join(root, 'src', 'content');
  const all = [];
  (function rec(d) {
    if (!fs.existsSync(d)) return;
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) rec(p);
      else if (/\.ya?ml$/.test(ent.name)) all.push(path.relative(root, p).split(path.sep).join('/'));
    }
  })(dir);
  for (const f of all.sort()) {
    if (!(f in raw.files)) {
      ctx.warn(f, '', '', 'this file is not read by the build: use the file names in docs/AUTHORING.md §2 (for example mNN/lN.yaml, interview/questions-<category>.yaml, reference/glossary-<part>.yaml)', 'files');
      continue;
    }
    const d = raw.files[f];
    if (d === undefined) ctx.error(f, '', '', 'the file is empty; write the page (AUTHORING §2) or delete the file', 'files');
    const page = /^src\/content\/m\d{2}\/(module|l\d+|lab|review|checkpoint)\.ya?ml$/.test(f);
    if (page && d != null && !isObj(d)) ctx.error(f, '', '', `a page file must be a mapping of fields (it is ${typeOf(d)}); see AUTHORING §3–§11`, 'files');
    if (/\.yml$/.test(f)) ctx.warn(f, '', '', 'use the .yaml extension', 'files');
  }
}

// ---------------------------------------------------------------- course.yaml
export function checkCourse(ctx) {
  const { course, P, outline, modulesById } = ctx;
  const F = 'src/content/course.yaml';
  const E = (field, msg) => ctx.error(F, '', field, msg, 'sessions');
  for (const k of ['title', 'subtitle', 'storageKey', 'factsDated']) if (!str(course[k])) E(k, 'missing; course.yaml needs title, subtitle, storageKey and factsDated');
  if (course.factsDated && !DATE_RE.test(String(course.factsDated))) E('factsDated', `"${course.factsDated}" must be a date like 2026-12-23`);

  // Modules and the lesson outline
  const mods = Array.isArray(course.modules) ? course.modules : [];
  if (!Array.isArray(course.modules)) E('modules', 'missing or not a list');
  if (P.modules != null && mods.length !== P.modules) E('modules', `${plural(mods.length, 'module')}; the course has ${P.modules} (BRIEF A6)`);
  const seenLesson = new Set();
  mods.forEach((m, i) => {
    const f = `modules[${i}]${m && m.id ? ` (${m.id})` : ''}`;
    if (!isObj(m)) { E(f, 'must be a mapping'); return; }
    const want = `m${String(i + 1).padStart(2, '0')}`;
    if (m.id !== want) E(`${f}.id`, `"${m.id}" should be "${want}" (modules are m01, m02, … in order)`);
    if (m.num !== i + 1) E(`${f}.num`, `${m.num} should be ${i + 1}`);
    if (!str(m.title)) E(`${f}.title`, 'missing');
    if (!str(m.short)) E(`${f}.short`, 'missing (a short title for navigation)');
    if (!(Array.isArray(course.phases) && course.phases.some((p) => p && p.num === m.phase))) E(`${f}.phase`, `${m.phase} is not a phase number in phases`);
    if (!Array.isArray(m.lessons) || !m.lessons.length) { E(`${f}.lessons`, 'missing or empty'); return; }
    m.lessons.forEach((l, j) => {
      const lf = `${f}.lessons[${j}]${l && l.id ? ` (${l.id})` : ''}`;
      if (!isObj(l)) { E(lf, 'must be a mapping'); return; }
      const wantId = `${m.id}-l${j + 1}`;
      if (l.id !== wantId) E(`${lf}.id`, `"${l.id}" should be "${wantId}" (lesson N of module NN is mNN-lN, in order)`);
      if (seenLesson.has(l.id)) E(`${lf}.id`, `duplicate lesson id "${l.id}"`);
      seenLesson.add(l.id);
      if (String(l.num) !== `${m.num}.${j + 1}`) E(`${lf}.num`, `"${l.num}" should be "${m.num}.${j + 1}" (a quoted string)`);
      if (!PAGE_KINDS.includes(l.kind)) E(`${lf}.kind`, `"${l.kind}" is not one of ${list(PAGE_KINDS)}`);
      if (![30, 60].includes(l.minutes)) E(`${lf}.minutes`, `${l.minutes} must be 60 or 30`);
      if (l.kind !== 'concept' && l.kind !== 'mc' && l.minutes !== 60) E(`${lf}.minutes`, 'walkthroughs are 60 minutes (AUTHORING §4)');
      if (!str(l.title)) E(`${lf}.title`, 'missing');
    });
  });

  // Session kinds and page kinds (BRIEF A5 session mix)
  const kindCount = {};
  for (const l of outline.values()) kindCount[l.kind] = (kindCount[l.kind] || 0) + 1;
  if (P.pageKinds) for (const [k, n] of Object.entries(P.pageKinds)) if ((kindCount[k] || 0) !== n) E('modules', `${plural(kindCount[k] || 0, `${k} page`)} in the outline; BRIEF A5 has ${n}`);

  // Sessions
  const sessions = Array.isArray(course.sessions) ? course.sessions : [];
  if (!Array.isArray(course.sessions)) { E('sessions', 'missing or not a list'); return; }
  if (P.sessions != null && sessions.length !== P.sessions) E('sessions', `${plural(sessions.length, 'session')}; the course has ${P.sessions} (BRIEF A5)`);
  const sById = new Map();
  const used = new Map();   // content id → [session ids]
  const sessKinds = {};
  sessions.forEach((s, i) => {
    const f = `sessions[${i}]${s && s.id ? ` (${s.id})` : ''}`;
    if (!isObj(s)) { E(f, 'must be a mapping'); return; }
    const want = `s${String(i + 1).padStart(2, '0')}`;
    if (s.id !== want) E(`${f}.id`, `"${s.id}" should be "${want}" (sessions are s01, s02, … in the standard order)`);
    if (sById.has(s.id)) E(`${f}.id`, `duplicate session id "${s.id}"`);
    sById.set(s.id, s);
    if (s.num !== i + 1) E(`${f}.num`, `${s.num} should be ${i + 1}`);
    if (!SESSION_KINDS.includes(s.kind)) E(`${f}.kind`, `"${s.kind}" is not one of ${list(SESSION_KINDS)}`);
    sessKinds[s.kind] = (sessKinds[s.kind] || 0) + 1;
    if (s.minutes !== P.sessionMinutes) E(`${f}.minutes`, `${s.minutes}; every session is ${P.sessionMinutes} minutes`);
    if (!str(s.title)) E(`${f}.title`, 'missing');
    const mod = modulesById.get(s.module);
    if (!mod) E(`${f}.module`, `"${s.module}" is not a module in modules`);
    else if (s.phase !== mod.phase) E(`${f}.phase`, `${s.phase}, but module ${mod.id} is in phase ${mod.phase}`);
    if (!Array.isArray(s.items) || !s.items.length) { E(`${f}.items`, 'missing or empty; list the content ids this session covers'); return; }
    let minutes = 0;
    const lessonsHere = [];
    for (const it of s.items) {
      (used.get(it) || used.set(it, []).get(it)).push(s.id);
      const kind = ctx.pageIds.get(it);
      if (!kind) { E(`${f}.items`, `"${it}" is not a lesson, lab, review or checkpoint in course.yaml`); continue; }
      const l = outline.get(it);
      if (l) {
        lessonsHere.push(l);
        minutes += l.minutes || 0;
        if (SESSION_PAGE_KIND[s.kind] && l.kind !== SESSION_PAGE_KIND[s.kind]) E(`${f}.items`, `"${it}" is a ${l.kind} page, but this is a ${s.kind} session (it holds ${SESSION_PAGE_KIND[s.kind]} pages)`);
        if (!SESSION_PAGE_KIND[s.kind]) E(`${f}.items`, `"${it}" is a lesson page in a ${s.kind} session`);
        if (mod && l.module !== mod.id) E(`${f}.items`, `"${it}" belongs to ${l.module}, not ${mod.id}`);
      } else {
        if (kind !== s.kind) E(`${f}.items`, `"${it}" is a ${kind}, but the session kind is ${s.kind}`);
        if (mod && mod[kind] !== it) E(`${f}.items`, `"${it}" is not the ${kind} of ${mod.id}`);
      }
    }
    if (SESSION_PAGE_KIND[s.kind]) {
      const thirties = lessonsHere.filter((l) => l.minutes === 30).length;
      if (minutes !== P.sessionMinutes) E(`${f}.items`, `lesson minutes add up to ${minutes}; a session holds one 60-minute lesson or two 30-minute lessons (${P.sessionMinutes} minutes)`);
      else if (thirties && (thirties !== 2 || lessonsHere.length !== 2)) E(`${f}.items`, 'a shared session holds exactly two 30-minute lessons');
    } else if (s.items.length !== 1) E(`${f}.items`, `a ${s.kind} session holds exactly one item`);
  });
  if (P.sessionKinds) for (const [k, n] of Object.entries(P.sessionKinds)) if ((sessKinds[k] || 0) !== n) E('sessions', `${plural(sessKinds[k] || 0, `${k} session`)}; BRIEF A5 has ${n}`);
  for (const [id] of ctx.pageIds) {
    const u = used.get(id) || [];
    if (!u.length) E('sessions', `"${id}" is not in any session; every lesson, lab, review and checkpoint appears in exactly one session`);
    else if (u.length > 1) E('sessions', `"${id}" appears in ${u.length} sessions (${u.join(', ')}); it must appear in exactly one`);
  }
  // Module session lists
  for (const m of modulesById.values()) {
    const mine = sessions.filter((s) => isObj(s) && s.module === m.id).map((s) => s.id);
    const listed = Array.isArray(m.sessions) ? m.sessions : [];
    if (JSON.stringify(mine) !== JSON.stringify(listed)) E(`modules (${m.id}).sessions`, `[${listed.join(', ')}] should be [${mine.join(', ')}] (the sessions whose module is ${m.id}, in order)`);
    if (typeof P.moduleSessions === 'number' && mine.length !== P.moduleSessions) E(`modules (${m.id}).sessions`, `${plural(mine.length, 'session')}; each module has ${P.moduleSessions} (BRIEF A6)`);
    if (m.review && m.checkpoint) E(`modules (${m.id})`, 'a module closes with a review or a checkpoint, not both');
    if (!m.review && !m.checkpoint) E(`modules (${m.id})`, 'a module closes with a review or a checkpoint (BRIEF A6)');
    for (const k of ['lab', 'review', 'checkpoint']) if (m[k] && m[k] !== `${m.id}-${k}`) E(`modules (${m.id}).${k}`, `"${m[k]}" should be "${m.id}-${k}"`);
  }
  // Phases
  const phases = Array.isArray(course.phases) ? course.phases : [];
  if (!Array.isArray(course.phases)) E('phases', 'missing or not a list');
  if (P.phases && phases.length !== P.phases.length) E('phases', `${plural(phases.length, 'phase')}; the course has ${P.phases.length} (BRIEF A5)`);
  let cursor = 0;
  phases.forEach((p, i) => {
    const f = `phases[${i}]${p && p.id ? ` (${p.id})` : ''}`;
    if (!isObj(p)) { E(f, 'must be a mapping'); return; }
    if (p.id !== `p${i + 1}`) E(`${f}.id`, `"${p.id}" should be "p${i + 1}"`);
    if (p.num !== i + 1) E(`${f}.num`, `${p.num} should be ${i + 1}`);
    for (const k of ['title', 'focus']) if (!str(p[k])) E(`${f}.${k}`, 'missing');
    const want = P.phases ? P.phases[i] : null;
    const listed = Array.isArray(p.sessions) ? p.sessions : [];
    if (want != null && listed.length !== want) E(`${f}.sessions`, `${plural(listed.length, 'session')}; BRIEF A5 gives phase ${i + 1} ${want} sessions`);
    const expected = sessions.slice(cursor, cursor + listed.length).map((s) => s && s.id);
    if (JSON.stringify(expected) !== JSON.stringify(listed)) E(`${f}.sessions`, `must be the next ${listed.length} sessions in order (${expected[0]}…${expected[expected.length - 1]})`);
    cursor += listed.length;
    for (const sid of listed) { const s = sById.get(sid); if (s && s.phase !== p.num) E(`${f}.sessions`, `${sid} has phase ${s.phase}, not ${p.num}`); }
    const ck = [...modulesById.values()].find((m) => m.checkpoint === p.checkpoint);
    if (!p.checkpoint || !ck) E(`${f}.checkpoint`, `"${p.checkpoint}" is not the checkpoint of a module`);
    else if (ck.phase !== p.num) E(`${f}.checkpoint`, `"${p.checkpoint}" belongs to module ${ck.id} in phase ${ck.phase}`);
  });
  if (P.phases && cursor !== sessions.length) E('phases', `the phases cover ${cursor} of ${sessions.length} sessions`);
  // Orders
  const ids = sessions.filter(isObj).map((s) => s.id);
  const orders = isObj(course.orders) ? course.orders : {};
  for (const name of ['standard', 'lldFirst']) {
    const o = orders[name];
    if (!Array.isArray(o)) { E(`orders.${name}`, 'missing; orders.standard and orders.lldFirst list every session id'); continue; }
    const dup = o.filter((x, i) => o.indexOf(x) !== i);
    const miss = ids.filter((x) => !o.includes(x));
    const extra = o.filter((x) => !ids.includes(x));
    if (dup.length || miss.length || extra.length) {
      E(`orders.${name}`, `must be a permutation of all ${ids.length} sessions${dup.length ? `; duplicates: ${[...new Set(dup)].join(', ')}` : ''}${miss.length ? `; missing: ${miss.join(', ')}` : ''}${extra.length ? `; unknown: ${extra.join(', ')}` : ''}`);
    }
  }
  if (Array.isArray(orders.standard) && JSON.stringify(orders.standard) !== JSON.stringify(ids)) ctx.warn(F, '', 'orders.standard', 'is not s01…sNN in order; COURSE.sessions are listed in the standard order (ARCHITECTURE §2)', 'sessions');
  // Paces
  const paces = isObj(course.paces) ? course.paces : {};
  for (const [name, perWeek] of Object.entries(P.paces || {})) {
    const p = paces[name];
    if (!isObj(p)) { E(`paces.${name}`, 'missing'); continue; }
    const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    const bad = days.filter((d) => !Number.isInteger(p[d]) || p[d] < 0 || p[d] > 3);
    if (bad.length) E(`paces.${name}`, `${bad.join(', ')} must be whole numbers 0–3`);
    else { const n = days.reduce((a, d) => a + p[d], 0); if (n !== perWeek) E(`paces.${name}`, `${n} sessions a week; BRIEF A5 says ${perWeek}`); }
  }
}

// ---------------------------------------------------------------- missing pages
export function checkMissing(ctx) {
  const { raw, modulesById } = ctx;
  for (const m of modulesById.values()) {
    const mf = `src/content/${m.id}/module.yaml`;
    if (!(mf in raw.files)) ctx.missing(mf, m.id, '', `module page not written yet: create ${mf} (AUTHORING §9)`);
    for (const l of Array.isArray(m.lessons) ? m.lessons : []) {
      if (!isObj(l) || !l.id) continue;
      const f = ctx.pageFile(l.id);
      if (!(f in raw.files)) ctx.missing(f, l.id, '', `${l.kind || 'lesson'} page ${l.num} not written yet: create ${f} (AUTHORING ${l.kind === 'walkthrough' ? '§4' : l.kind === 'mc' ? '§5' : '§3'})`);
    }
    for (const k of ['lab', 'review', 'checkpoint']) {
      if (!m[k]) continue;
      const f = `src/content/${m.id}/${k}.yaml`;
      if (!(f in raw.files)) ctx.missing(f, m[k], '', `${k} page not written yet: create ${f} (AUTHORING ${k === 'lab' ? '§10' : '§11'})`);
    }
  }
}

// ---------------------------------------------------------------- questions (AUTHORING §6)
/**
 * Checks one question. where = { file, id (page id), field (path such as quick[1]), types (allowed), ids (Set
 * for per-page uniqueness) }. Estimate questions are collected in ctx.estimateAsks for the estimator check.
 */
export function checkQuestion(ctx, q, where) {
  const { file, id } = where;
  const f = `${where.field}${q && q.id != null ? ` (${q.id})` : ''}`;
  const E = (field, msg) => ctx.error(file, id, field ? `${f}.${field}` : f, msg, 'questions');
  const W = (field, msg) => ctx.warn(file, id, field ? `${f}.${field}` : f, msg, 'questions');
  if (!isObj(q)) { E('', `must be a question mapping { id, type, q, … } (it is ${typeOf(q)}; AUTHORING §6)`); return; }
  if (q.id == null || String(q.id).trim() === '') E('id', 'missing; every question has an id unique within its page');
  else if (where.ids) {
    if (where.ids.has(String(q.id))) E('id', `duplicate question id "${q.id}" in this page; ids are unique within a page (module quiz ids within the module)`);
    where.ids.add(String(q.id));
  }
  if (!Q_TYPES.includes(q.type)) { E('type', `"${q.type}" is not one of ${list(Q_TYPES)}`); return; }
  if (where.types && !where.types.includes(q.type)) E('type', `${q.type} is not allowed here (${list(where.types)})`);
  const needQ = !['design', 'code'].includes(q.type);
  if (needQ && !str(q.q)) E('q', 'missing: the question text');
  if (!needQ && !str(q.q) && !str(q.prompt)) E('prompt', `missing: a ${q.type} task needs prompt (md)`);
  const why = (field = 'why') => { if (!str(q[field])) E(field, `missing: explain the answer (md); every ${q.type} question explains itself`); };
  const options = () => {
    if (!Array.isArray(q.options) || q.options.length < 2) { E('options', 'needs a list of at least 2 options { text, correct?, why }'); return []; }
    q.options.forEach((o, i) => {
      if (!isObj(o)) { E(`options[${i}]`, 'must be { text, correct?, why }'); return; }
      if (!str(o.text) && !num(o.text)) E(`options[${i}].text`, 'missing');
      if (!str(o.why)) E(`options[${i}].why`, 'missing: every option says why it is right or wrong (B9)');
      if (o.correct != null && typeof o.correct !== 'boolean') E(`options[${i}].correct`, 'must be true or false');
    });
    const texts = q.options.filter(isObj).map((o) => String(o.text).trim().toLowerCase());
    const dup = texts.filter((t, i) => texts.indexOf(t) !== i);
    if (dup.length) E('options', `duplicate option text "${dup[0]}"`);
    return q.options.filter((o) => isObj(o) && o.correct === true);
  };
  switch (q.type) {
    case 'single': {
      const c = options();
      if (Array.isArray(q.options) && q.options.length >= 2 && c.length !== 1) E('options', `${plural(c.length, 'option')} marked correct; a single question has exactly one (correct: true)`);
      break;
    }
    case 'multi': {
      const c = options();
      if (Array.isArray(q.options) && q.options.length >= 2) {
        if (c.length < 2) E('options', `${plural(c.length, 'option')} marked correct; a multi question has two or more (use single for one)`);
        else if (c.length === q.options.length) W('options', 'every option is correct; add at least one wrong option so the question tests something');
      }
      break;
    }
    case 'order':
      if (!Array.isArray(q.items) || q.items.length < 3) E('items', 'needs at least 3 items, written in the correct order');
      else if (q.items.some((x) => !str(x) && !num(x))) E('items', 'every item is a short inline text');
      why();
      break;
    case 'match':
      if (!Array.isArray(q.pairs) || q.pairs.length < 3) E('pairs', 'needs at least 3 pairs { left, right, why? }');
      else {
        q.pairs.forEach((p, i) => { if (!isObj(p) || !(str(p.left) || num(p.left)) || !(str(p.right) || num(p.right))) E(`pairs[${i}]`, 'needs left and right'); });
        const lefts = q.pairs.filter(isObj).map((p) => String(p.left));
        const rights = q.pairs.filter(isObj).map((p) => String(p.right));
        if (new Set(lefts).size !== lefts.length || new Set(rights).size !== rights.length) E('pairs', 'left and right values must be unique, or the match is ambiguous');
      }
      why();
      break;
    case 'text':
      if ((!Array.isArray(q.accept) || !q.accept.length || q.accept.some((a) => !str(a) && !num(a))) && !str(q.pattern)) E('accept', 'needs accept: [answers] (or pattern: a regex)');
      if (q.pattern != null) { try { new RegExp(String(q.pattern), 'iu'); } catch (e) { E('pattern', `does not compile as a JavaScript regex: ${e.message}`); } }
      why();
      break;
    case 'number':
      if (!num(q.answer)) E('answer', `must be a number (it is ${typeOf(q.answer)})`);
      if (!isObj(q.tolerance)) E('tolerance', 'needs { rel: 0.1 } or { abs: 5 } or { factor: 2 }');
      else {
        const keys = Object.keys(q.tolerance).filter((k) => ['rel', 'abs', 'factor'].includes(k));
        if (keys.length !== 1 || Object.keys(q.tolerance).length !== 1) E('tolerance', 'use exactly one of rel, abs or factor');
        else {
          const k = keys[0], v = q.tolerance[k];
          if (!num(v) || (k === 'abs' ? v < 0 : k === 'factor' ? v <= 1 : v <= 0)) E(`tolerance.${k}`, k === 'abs' ? 'must be a number of units, 0 or more' : k === 'factor' ? 'must be a number above 1 (2 = within a factor of two)' : 'must be a positive fraction (0.1 = within 10%)');
        }
      }
      if (!str(q.unit)) W('unit', 'missing; say what the number counts (ms, QPS, GB, ₹)');
      why();
      break;
    case 'estimate':
      if (!isObj(q.inputs) && !str(q.preset)) E('inputs', 'needs inputs: { … } or preset: <id> (MODELS.md §2)');
      if (q.preset != null && !ctx.loaded.presets[q.preset]) E('preset', `"${q.preset}" is not a preset (src/content/presets.yaml or a page's presets:)`);
      if (!str(q.ask)) E('ask', 'missing: the estimator output the learner estimates (for example peakReadQps)');
      else (ctx.estimateAsks = ctx.estimateAsks || []).push({ file, id, field: `${f}.ask`, ask: q.ask, inputs: q.inputs, preset: q.preset });
      why();
      break;
    case 'open':
      if (!str(q.model)) E('model', 'missing: the model answer (md), shown after the learner commits');
      if (!Array.isArray(q.checklist) || !q.checklist.length) E('checklist', 'missing: the self-check list (inline items)');
      break;
    case 'design':
      if (!str(q.prompt) && !str(q.q)) break;
      if (!num(q.minutes) || q.minutes <= 0) E('minutes', 'missing: the timebox in minutes');
      if (!Array.isArray(q.checklist) || !q.checklist.length) E('checklist', 'missing: the self-review checklist (inline items)');
      if (!str(q.model)) E('model', 'missing: the model answer (md), shown after commit');
      if (q.first != null && typeof q.first !== 'boolean') E('first', 'must be true or false');
      break;
    case 'code':
      if (!str(q.starter)) E('starter', 'missing: the starter folder path (for example labs/mc/01-lru-cache/starter)');
      else if (!ctx.exists(String(q.starter))) E('starter', `${q.starter} does not exist (paths are relative to the repository root)`);
      if (!num(q.minutes) || q.minutes <= 0) E('minutes', 'missing: the timebox in minutes');
      if (!str(q.expect)) E('expect', 'missing: the expected summary line, for example "Tests run: 12, Failures: 0, Errors: 0"');
      break;
    default: break;
  }
  if (q.task != null && !TASKS.includes(q.task)) E('task', `"${q.task}" is not one of ${list(TASKS)}`);
  if (q.difficulty != null && !DIFFICULTY.includes(q.difficulty)) E('difficulty', `"${q.difficulty}" is not one of ${list(DIFFICULTY)}`);
}

function checkQuestions(ctx, arr, where, { min, max, exact, label }) {
  const { file, id } = where;
  if (!Array.isArray(arr)) { ctx.error(file, id, where.field, `missing: ${label} (a list of questions, AUTHORING §6)`, 'anatomy'); return []; }
  const n = arr.length;
  if (exact != null && n !== exact) ctx.error(file, id, where.field, `${plural(n, 'question')}; ${label} has exactly ${exact}`, 'anatomy');
  if (min != null && n < min) ctx.error(file, id, where.field, `${plural(n, 'question')}; ${label} needs at least ${min}${max ? ` (${min}–${max})` : ''}`, 'anatomy');
  if (max != null && n > max) ctx.error(file, id, where.field, `${plural(n, 'question')}; ${label} has at most ${max}`, 'anatomy');
  arr.forEach((q, i) => checkQuestion(ctx, q, { ...where, field: `${where.field}[${i}]` }));
  return arr;
}

// ---------------------------------------------------------------- lesson pages (AUTHORING §3–§5)
export function checkLessons(ctx) {
  for (const [id, l] of ctx.outline) {
    const page = ctx.raw.pages[id];
    if (!page) continue;
    checkLesson(ctx, id, page.data, page.file, l);
  }
}

function checkLesson(ctx, id, d, file, l) {
  const { P } = ctx;
  const E = (field, msg, rule = 'anatomy') => ctx.error(file, id, field, msg, rule);
  const W = (field, msg, rule = 'anatomy') => ctx.warn(file, id, field, msg, rule);
  const sec = l.kind === 'walkthrough' ? '§4' : l.kind === 'mc' ? '§5' : '§3';
  unknownFields(ctx, d, [...KNOWN.page, ...(KNOWN[l.kind] || [])], { file, id, section: `AUTHORING ${sec}` });
  const md = (v, field, what) => {
    if (v != null && typeof v !== 'string') E(field, `must be Markdown text (a block scalar, field: |), not ${typeOf(v)}: ${what} (AUTHORING ${sec})`);
    else if (!str(v)) E(field, `missing: ${what} (AUTHORING ${sec})`);
  };
  // Header
  if (d.id !== id) E('id', `${d.id == null ? 'missing' : `"${d.id}" does not match the file name`}; ${file} has id: ${id}`, 'ids');
  if (d.num == null) E('num', `missing; use num: "${l.num}"`);
  else if (typeof d.num !== 'string') E('num', `write it as a quoted string: num: "${l.num}"`);
  else if (d.num !== String(l.num)) E('num', `"${d.num}" does not match course.yaml ("${l.num}")`);
  if (d.kind !== l.kind) E('kind', `${d.kind == null ? 'missing' : `"${d.kind}"`}; course.yaml lists ${id} as kind: ${l.kind}`);
  if (!str(d.title)) E('title', 'missing');
  else if (str(l.title) && d.title.trim() !== l.title.trim()) W('title', `"${d.title}" differs from course.yaml ("${l.title}"); the plan and sessions show the course.yaml title, so keep them the same`);
  if (d.minutes !== l.minutes) E('minutes', `${d.minutes == null ? 'missing' : d.minutes}; course.yaml gives ${id} ${l.minutes} minutes`);
  if (!LABELS.includes(d.label)) E('label', `${d.label == null ? 'missing' : `"${d.label}"`}; use one of ${list(LABELS)}`);
  if (!Array.isArray(d.prereqs)) E('prereqs', 'missing; use a list of lesson ids, or [] when there are none');
  else d.prereqs.forEach((p, i) => {
    if (p === id) E(`prereqs[${i}]`, 'a lesson cannot be its own prerequisite');
    else if (!ctx.outline.has(p)) E(`prereqs[${i}]`, `"${p}" is not a lesson id in course.yaml`, 'refs');
  });
  if (d.topics != null && (!Array.isArray(d.topics) || d.topics.some((t) => !str(t)))) E('topics', 'must be a list of short tags');
  // Common anatomy
  md(d.simple, 'simple', '"In simple words", 2–4 sentences');
  if (!isObj(d.analogy)) E('analogy', `missing: { text, limit } (AUTHORING ${sec})`);
  else { md(d.analogy.text, 'analogy.text', 'the analogy paragraph'); md(d.analogy.limit, 'analogy.limit', 'one sentence on where the analogy stops being accurate'); }
  if (!Array.isArray(d.mistakes)) E('mistakes', `missing: 3–6 { mistake, fix } items (AUTHORING ${sec})`);
  else {
    if (d.mistakes.length < 3 || d.mistakes.length > 6) E('mistakes', `${plural(d.mistakes.length, 'item')}; a lesson has 3–6 common mistakes`);
    d.mistakes.forEach((m, i) => { if (!isObj(m) || !str(m.mistake) || !str(m.fix)) E(`mistakes[${i}]`, 'needs mistake (inline) and fix (md)'); });
  }
  md(d.production, 'production', '"In production": trade-offs, performance, cost, security');
  md(d.deeper, 'deeper', l.kind === 'mc' ? '"Go deeper": the extensions interviewers add' : '"Go deeper": detail for follow-up questions');
  if (!isObj(d.interview)) E('interview', `missing: { answer, followups } (AUTHORING ${sec})`);
  else {
    md(d.interview.answer, 'interview.answer', l.kind === 'walkthrough' ? 'the 3-minute spoken summary' : 'the 30–45 second spoken answer');
    if (!Array.isArray(d.interview.followups) || d.interview.followups.length !== 2) E('interview.followups', `${Array.isArray(d.interview.followups) ? plural(d.interview.followups.length, 'follow-up') : 'missing'}; give exactly 2 { q, a }`);
    else d.interview.followups.forEach((x, i) => { if (!isObj(x) || !str(x.q) || !str(x.a)) E(`interview.followups[${i}]`, 'needs q (inline) and a (md)'); });
  }
  if (!isObj(d.recall)) E('recall', `missing: { line, cards } (AUTHORING ${sec})`);
  else {
    if (!str(d.recall.line)) E('recall.line', 'missing: the one-line summary');
    if (!Array.isArray(d.recall.cards) || d.recall.cards.length < 2 || d.recall.cards.length > 4) E('recall.cards', `${Array.isArray(d.recall.cards) ? plural(d.recall.cards.length, 'card') : 'missing'}; a lesson has 2–4 flashcards { front, back }`);
    if (Array.isArray(d.recall.cards)) d.recall.cards.forEach((c, i) => {
      if (!isObj(c)) { E(`recall.cards[${i}]`, 'must be { front, back }', 'cards'); return; }
      if (!str(c.front)) E(`recall.cards[${i}].front`, 'missing: a flashcard needs both sides', 'cards');
      if (!str(c.back)) E(`recall.cards[${i}].back`, 'missing: a flashcard needs both sides', 'cards');
    });
  }
  const ids = new Set();
  checkQuestions(ctx, d.quick, { file, id, field: 'quick', ids }, { exact: 3, label: 'quick (the three quick questions at the end)' });
  const tryit = checkQuestions(ctx, d.tryit, { file, id, field: 'tryit', ids }, { min: 1, max: 4, label: 'tryit ("Try it": 1–4 tasks)' });
  checkRefs(ctx, d.references, { file, id, field: 'references', min: 1, max: 3, what: 'a lesson lists 1–3 official references' });

  // Kind-specific parts
  if (l.kind === 'concept') {
    md(d.how, 'how', '"How it works"');
    if (d.design) W('design', 'concept pages do not use design (that is the walkthrough layout); move it into how');
    checkExample(ctx, id, file, d.example);
    if (P.words && str(d.how)) {
      const n = wordCount(d.how), [lo, hi] = l.minutes === 30 ? [800, 1300] : [1500, 2500];
      if (n < lo * 0.8 || n > hi * 1.25) W('how', `about ${n} words; a ${l.minutes}-minute lesson has about ${lo.toLocaleString('en-GB')}–${hi.toLocaleString('en-GB')} (AUTHORING §3)`, 'length');
    }
  } else if (l.kind === 'walkthrough') {
    checkWalkthrough(ctx, id, file, d, tryit);
  } else if (l.kind === 'mc') {
    checkMc(ctx, id, file, d, tryit);
  }
  if (P.words && isObj(d.interview) && str(d.interview.answer)) {
    const n = wordCount(d.interview.answer);
    const [lo, hi] = l.kind === 'walkthrough' ? [350, 450] : [80, 120];
    if (n < lo * 0.75 || n > hi * 1.3) W('interview.answer', `about ${n} words; ${l.kind === 'walkthrough' ? 'the 3-minute summary is about 350–450 words' : 'a 30–45 second answer is about 80–120 words'} (AUTHORING §1)`, 'length');
  }
  // Part order (the app shows the parts in the B4 order; keep the file in the same order)
  const keys = Object.keys(d).map((k) => (k === 'design' ? 'how' : k)).filter((k) => ORDER.includes(k));
  for (let i = 1; i < keys.length; i++) {
    if (ORDER.indexOf(keys[i]) < ORDER.indexOf(keys[i - 1])) {
      W('', `parts are out of order: ${keys[i]} comes after ${keys[i - 1]}; the lesson anatomy order is ${ORDER.join(', ')} (BRIEF B4)`, 'order');
      break;
    }
  }
}

export function checkRefs(ctx, refs, { file, id, field, min, max, what }) {
  if (!Array.isArray(refs)) { ctx.error(file, id, field, `missing: ${what} { title, url, publisher }`, 'anatomy'); return; }
  if (refs.length < min || refs.length > max) ctx.error(file, id, field, `${plural(refs.length, 'reference')}; ${what}`, 'anatomy');
  refs.forEach((r, i) => {
    if (!isObj(r)) { ctx.error(file, id, `${field}[${i}]`, 'must be { title, url, publisher }', 'anatomy'); return; }
    for (const k of ['title', 'url', 'publisher']) if (!str(r[k])) ctx.error(file, id, `${field}[${i}].${k}`, 'missing', 'anatomy');
  });
}

function checkExample(ctx, id, file, ex) {
  const E = (field, msg, rule = 'examples') => ctx.error(file, id, field, msg, rule);
  if (!isObj(ex)) { E('example', 'missing: "Worked example" { intro, tabs, after } (AUTHORING §8)', 'anatomy'); return; }
  unknownFields(ctx, ex, KNOWN.conceptExample, { file, id, base: 'example', section: 'AUTHORING §8' });
  if (!str(ex.intro)) E('example.intro', 'missing (md)', 'anatomy');
  if (!str(ex.after)) E('example.after', 'missing (md): what the output shows', 'anatomy');
  if (!Array.isArray(ex.tabs) || ex.tabs.length < 1 || ex.tabs.length > 4) { E('example.tabs', `${Array.isArray(ex.tabs) ? plural(ex.tabs.length, 'tab') : 'missing'}; a worked example has 1–4 tabs`, 'anatomy'); if (!Array.isArray(ex.tabs)) return; }
  const conv = ctx.C.lessons[id] && ctx.C.lessons[id].example && Array.isArray(ctx.C.lessons[id].example.tabs) ? ctx.C.lessons[id].example.tabs : [];
  const tabIds = ex.tabs.filter(isObj).map((t) => t.id);
  const runnableIds = new Set(ex.tabs.filter((t) => isObj(t) && (t.run || t.commands)).map((t) => t.id));
  const seen = new Set();
  ex.tabs.forEach((t, i) => {
    const f = `example.tabs[${i}]${isObj(t) && t.id ? ` (${t.id})` : ''}`;
    if (!isObj(t)) { E(f, 'must be a tab mapping { id, label, lang, source|code|commands, … }'); return; }
    unknownFields(ctx, t, KNOWN.tab, { file, id, base: f, section: 'AUTHORING §8' });
    if (isObj(t.run)) unknownFields(ctx, t.run, KNOWN.run, { file, id, base: `${f}.run`, section: 'AUTHORING §8' });
    if (!str(t.id)) E(`${f}.id`, 'missing: a tab id unique in the page');
    else { if (seen.has(t.id)) E(`${f}.id`, `duplicate tab id "${t.id}"`); seen.add(t.id); if (!ID_RE.test(t.id)) E(`${f}.id`, `"${t.id}" must be lower case with hyphens`, 'ids'); }
    if (!str(t.label)) E(`${f}.label`, 'missing: the tab label (for example "Java 25")');
    if (!TAB_LANGS.includes(t.lang)) E(`${f}.lang`, `${t.lang == null ? 'missing' : `"${t.lang}"`}; use one of ${list(TAB_LANGS)}`);
    const hasBody = str(t.source) || str(t.code) || (Array.isArray(t.commands) && t.commands.length);
    if (!hasBody) E(f, 'needs source: <path>, code: | … or commands: [ { cmd } ]');
    if (t.source != null && t.code != null) ctx.warn(file, id, f, 'has both source and code; the page shows the source file', 'examples');
    if (t.commands != null) {
      if (!Array.isArray(t.commands) || !t.commands.length) E(`${f}.commands`, 'must be a list of { cmd }');
      else t.commands.forEach((c, j) => { if (!isObj(c) || !str(c.cmd)) E(`${f}.commands[${j}]`, 'needs cmd'); });
      if (t.lang !== 'console') E(`${f}.lang`, 'tabs with commands use lang: console');
    }
    if (t.highlight != null && (!Array.isArray(t.highlight) || t.highlight.some((n) => !Number.isInteger(n) || n < 1))) E(`${f}.highlight`, 'must be a list of line numbers');
    const runnable = !!(t.run || t.commands);
    if (runnable) {
      if (t.status != null) E(`${f}.status`, `a runnable tab has no status (it is "${t.status}"); remove run to mark it illustrative`);
      if (t.run != null && !isObj(t.run)) E(`${f}.run`, 'must be a mapping { cmd, needs, compare, timeout }');
      const run = isObj(t.run) ? t.run : {};
      if (!t.commands && !str(run.cmd)) E(`${f}.run.cmd`, 'missing: the command to run (for example "java Ring.java")');
      if (run.needs != null && (!Array.isArray(run.needs) || run.needs.some((n) => !NEEDS.includes(n)))) E(`${f}.run.needs`, `must be a list of ${list(NEEDS)}`);
      if (run.compare != null && !COMPARE.includes(run.compare)) E(`${f}.run.compare`, `"${run.compare}" is not one of ${list(COMPARE)}`);
      if (run.timeout != null && (!num(run.timeout) || run.timeout <= 0)) E(`${f}.run.timeout`, 'must be a number of seconds');
      if (run.expectExit != null && !Number.isInteger(run.expectExit)) E(`${f}.run.expectExit`, 'must be an exit code (a whole number)');
      if (run.file != null && (!str(run.file) || /[\\/]/.test(run.file))) E(`${f}.run.file`, 'must be a plain file name for the inline code');
      const lay = exampleLayoutOf(ctx, t);
      if (lay.error) E(`${f}.run.cwd`, lay.error);
      const c = conv.find((x) => x && x.id === t.id);
      const rec = c ? c.recorded : null;
      const runCmd = `node tools/run-examples.mjs --only ${id}`;
      if (!rec) E(f, `no recorded output: run ${runCmd} (the page shows only real, recorded output, B8)`);
      else if (rec.stale) E(f, `the recording is out of date (the source, the folder or the command changed since ${rec.ranAt || 'it was recorded'}); re-run ${runCmd}`);
      else {
        const want = Number.isInteger(run.expectExit) ? run.expectExit : 0;
        if (rec.exitCode !== want) E(f, `the recorded run exited with ${rec.exitCode} (expected ${want}); fix the example and re-run ${runCmd}`);
      }
    } else if (t.status === 'illustrative') {
      if (!str(t.note)) E(`${f}.note`, 'an illustrative tab says in note why it was not run (for example "needs Docker Desktop")');
    } else if (t.status === 'config') {
      if (!str(t.usedBy)) E(`${f}.usedBy`, 'a config tab names the runnable tab that uses it (usedBy: <tabId>)');
      else if (!tabIds.includes(t.usedBy)) E(`${f}.usedBy`, `"${t.usedBy}" is not a tab on this page`);
      else if (!runnableIds.has(t.usedBy)) E(`${f}.usedBy`, `"${t.usedBy}" is not runnable, so it does not exercise this configuration`);
    } else {
      E(f, `${t.status == null ? 'is neither runnable nor labelled' : `status "${t.status}" is unknown`}: add run: { cmd } (recorded by the runner), status: illustrative with a note, or status: config with usedBy (AUTHORING §8)`);
    }
  });
}

const exampleLayoutOf = (ctx, tab) => exampleLayout(tab, ctx.root);

function checkWalkthrough(ctx, id, file, d, tryit) {
  const { P } = ctx;
  const E = (field, msg, rule = 'walkthrough') => ctx.error(file, id, field, msg, rule);
  const W = (field, msg, rule = 'walkthrough') => ctx.warn(file, id, field, msg, rule);
  const l = ctx.outline.get(id);
  if (!ASSIST.includes(d.assist)) E('assist', `${d.assist == null ? 'missing' : `"${d.assist}"`}; use worked (M1–M6), partial (M7) or independent (M8)`);
  else if (P.assist && P.assist[l.module] && P.assist[l.module] !== d.assist) W('assist', `"${d.assist}" in ${l.module}; help fades by module: ${l.module} walkthroughs are ${P.assist[l.module]} (BRIEF A5)`);
  if (!str(d.prompt)) E('prompt', 'missing: the interview prompt as an interviewer would say it (md)');
  if (d.how != null) W('how', 'walkthroughs do not use how; the design goes under design.* (AUTHORING §4), so how would not be shown');
  const dz = d.design;
  if (!isObj(dz)) { E('design', 'missing: requirements, estimates, api, data, diagram, deepdives, failures, tradeoffs, levels and rubric (BRIEF A13)'); }
  else {
    unknownFields(ctx, dz, KNOWN.design, { file, id, base: 'design', section: 'AUTHORING §4' });
    if (isObj(dz.estimates)) unknownFields(ctx, dz.estimates, KNOWN.estimates, { file, id, base: 'design.estimates', section: 'AUTHORING §4' });
    const need = (k, what) => { if (!str(dz[k])) E(`design.${k}`, `missing: ${what} (BRIEF A13)`); };
    need('requirements', 'the functional scope, non-goals and numeric non-functional targets');
    if (!isObj(dz.estimates)) E('design.estimates', 'missing: { inputs or preset, expect, discussion } (BRIEF A13)');
    else {
      const es = dz.estimates;
      if (!isObj(es.inputs) && !str(es.preset)) E('design.estimates', 'needs inputs: { … } or preset: <id> (MODELS.md §2)');
      if (es.preset != null && !ctx.loaded.presets[es.preset]) E('design.estimates.preset', `"${es.preset}" is not a preset (src/content/presets.yaml or this page's presets:)`, 'estimates');
      if (!isObj(es.expect) || !Object.keys(es.expect).length) E('design.estimates.expect', 'missing: { <output>: value } for every number the page quotes (the validator recomputes them)');
      if (!str(es.discussion)) E('design.estimates.discussion', 'missing (md): what the numbers mean for the design; embed {{widget:estimator preset=<id>}}');
      (ctx.estimates = ctx.estimates || []).push({ file, id, field: 'design.estimates', inputs: es.inputs, preset: es.preset, expect: es.expect });
    }
    need('api', 'the API: resources, verbs, request and response shapes');
    need('data', 'the data model: entities, keys, indexes and access patterns');
    if (!str(dz.diagram)) E('design.diagram', 'missing: the id of the high-level design diagram (kind: arch)');
    else (ctx.diagramRefs = ctx.diagramRefs || []).push({ file, id, field: 'design.diagram', ref: dz.diagram, kind: 'arch' });
    if (!str(dz.flow)) W('design.flow', 'recommended: trace one request end to end');
    if (!Array.isArray(dz.deepdives) || dz.deepdives.length < 2 || dz.deepdives.length > 3) E('design.deepdives', `${Array.isArray(dz.deepdives) ? plural(dz.deepdives.length, 'deep dive') : 'missing'}; a walkthrough has 2–3 deep dives { title, body, learner? } (BRIEF A13)`);
    if (Array.isArray(dz.deepdives)) dz.deepdives.forEach((x, i) => { if (!isObj(x) || !str(x.title) || !str(x.body)) E(`design.deepdives[${i}]`, 'needs title and body (md)'); });
    if (d.assist === 'partial' && !(Array.isArray(dz.deepdives) && dz.deepdives.some((x) => isObj(x) && str(x.learner)))) E('design.deepdives', 'assist: partial pages ask the learner to complete at least one deep dive: add learner: (md) to one of them');
    need('failures', 'failure handling: each component failing, retries, idempotency, degradation');
    need('tradeoffs', 'the trade-offs: choices made and what they cost');
    if (!isObj(dz.levels)) E('design.levels', 'missing: { sde1, sde2, senior } expectations (BRIEF A13)');
    else for (const k of ['sde1', 'sde2', 'senior']) if (!str(dz.levels[k])) E(`design.levels.${k}`, 'missing: what this level must show on this prompt (BRIEF A13)');
    checkRubric(ctx, dz.rubric, { file, id, field: 'design.rubric' });
  }
  if (!isObj(d.example)) E('example', 'missing: { sde2, senior } model answers (AUTHORING §4)');
  else {
    unknownFields(ctx, d.example, KNOWN.walkExample, { file, id, base: 'example', section: 'AUTHORING §4' });
    for (const k of ['sde2', 'senior']) if (!str(d.example[k])) E(`example.${k}`, `missing: the ${k === 'sde2' ? 'SDE-2 model answer' : 'senior additions'} (md)`);
    // Optional runnable demonstrations: the same tab rules as a concept lesson's worked example (AUTHORING §4, §8).
    if (d.example.tabs != null) checkExample(ctx, id, file, { intro: str(d.example.intro) ? d.example.intro : '-', after: str(d.example.after) ? d.example.after : '-', tabs: d.example.tabs });
  }
  if (Array.isArray(tryit) && tryit.length && !(isObj(tryit[0]) && tryit[0].type === 'design')) E('tryit[0]', 'the first Try it task of a walkthrough is type: design (the timed canvas round, AUTHORING §4)');
  if (d.continues != null) {
    const c = ctx.outline.get(d.continues);
    if (!c) E('continues', `"${d.continues}" is not a lesson id`, 'refs');
    else if (c.kind !== 'walkthrough') E('continues', `"${d.continues}" is not a walkthrough`, 'refs');
  }
}

export function checkRubric(ctx, rubric, { file, id, field }) {
  if (!isObj(rubric)) { ctx.error(file, id, field, `missing: the A10 rubric, { ${RUBRIC_DIMS.join(', ')} } each with two and four`, 'rubric'); return; }
  for (const k of RUBRIC_DIMS) {
    const v = rubric[k];
    if (!isObj(v)) ctx.error(file, id, `${field}.${k}`, 'missing: { two, four } (what a 2 and a 4 sound like on this prompt)', 'rubric');
    else for (const s of ['two', 'four']) if (!str(v[s])) ctx.error(file, id, `${field}.${k}.${s}`, 'missing', 'rubric');
  }
  for (const k of Object.keys(rubric)) if (!RUBRIC_DIMS.includes(k)) ctx.error(file, id, `${field}.${k}`, `unknown rubric dimension; the eight are ${RUBRIC_DIMS.join(', ')}`, 'rubric');
}

function checkMc(ctx, id, file, d, tryit) {
  const { P } = ctx;
  const E = (field, msg, rule = 'mc') => ctx.error(file, id, field, msg, rule);
  const W = (field, msg, rule = 'mc') => ctx.warn(file, id, field, msg, rule);
  const mc = isObj(d.mc) ? d.mc : null;
  let row = null;
  if (!mc) E('mc', 'missing: { problem, dir, timebox } (AUTHORING §5)');
  else {
    unknownFields(ctx, mc, KNOWN.mcMeta, { file, id, base: 'mc', section: 'AUTHORING §5' });
    row = P.mc ? P.mc[mc.problem] : null;
    const mine = P.mc ? Object.entries(P.mc).find(([, r]) => r.lesson === id) : null;
    if (!str(mc.problem)) E('mc.problem', `missing${mine ? `; this lesson is ${mine[0]}` : ''}`);
    else if (!row) E('mc.problem', `"${mc.problem}" is not in the machine-coding table (AUTHORING §5)${mine ? `; this lesson is ${mine[0]}` : ''}`);
    else if (row.lesson !== id) E('mc.problem', `${mc.problem} is lesson ${row.lesson}, not ${id}${mine ? `; this lesson is ${mine[0]}` : ''}`);
    const wantDir = mine ? mine[1].dir : row && row.dir;
    if (!str(mc.dir)) E('mc.dir', `missing${wantDir ? `; use ${wantDir}` : ''}`);
    else {
      const dir = String(mc.dir).replace(/\/+$/, '');
      if (wantDir && dir !== wantDir) E('mc.dir', `"${mc.dir}" should be ${wantDir} (AUTHORING §5)`);
      if (!ctx.isDir(dir)) E('mc.dir', `${dir} does not exist yet: create PROMPT.md, starter/, solution/, DESIGN.md and RUBRIC.md there (AUTHORING §5)`);
      else {
        for (const f of ['PROMPT.md', 'DESIGN.md', 'RUBRIC.md']) if (!ctx.exists(`${dir}/${f}`)) E('mc.dir', `${dir}/${f} is missing (AUTHORING §5)`);
        for (const f of ['starter', 'solution']) if (!ctx.isDir(`${dir}/${f}`)) E('mc.dir', `${dir}/${f}/ is missing (AUTHORING §5)`);
        if (ctx.isDir(`${dir}/solution`)) {
          if (!ctx.exists(`${dir}/solution/pom.xml`)) E('mc.dir', `${dir}/solution/pom.xml is missing: the solution is a Maven project`);
          if (!ctx.exists(`${dir}/solution/mvnw`)) E('mc.dir', `${dir}/solution/mvnw is missing: copy the wrapper from tools/sandbox/mvnw-template/`);
          else if (!isExecutable(path.join(ctx.root, dir, 'solution', 'mvnw'))) W('mc.dir', `${dir}/solution/mvnw is not executable: run chmod +x on it so ./mvnw works after a clone`);
        }
        if (P.mcStarterTests && P.mcStarterTests.includes(mc.problem) && ctx.isDir(`${dir}/starter`) && !hasFile(path.join(ctx.root, dir, 'starter'), /Test\.java$/)) W('mc.dir', `${dir}/starter/ has no *Test.java; the starters for ${P.mcStarterTests[0]}–${P.mcStarterTests[P.mcStarterTests.length - 1]} include interfaces and a failing test (AUTHORING §5)`);
      }
    }
    if (![60, 90].includes(mc.timebox)) E('mc.timebox', `${mc.timebox == null ? 'missing' : mc.timebox}; the timed build is 60 minutes (or 90)`);
  }
  const h = isObj(d.how) ? d.how : null;
  if (!h) E('how', 'missing: { requirements, entities, diagrams, patterns, concurrency } (AUTHORING §5)');
  else {
    unknownFields(ctx, h, KNOWN.mcHow, { file, id, base: 'how', section: 'AUTHORING §5' });
    for (const [k, what] of [['requirements', 'the requirements, assumptions and likely extensions'], ['entities', 'entities and responsibilities'], ['patterns', 'the patterns used and the wording that suggested each']]) if (!str(h[k])) E(`how.${k}`, `missing: ${what}`);
    if (!str(h.concurrency) && row && row.concurrency) E('how.concurrency', 'missing: the thread-safety analysis (this problem has shared state, AUTHORING §5)');
    if (!Array.isArray(h.diagrams) || h.diagrams.length !== 2) E('how.diagrams', 'needs [classDiagramId, sequenceDiagramId] (kinds class and seq)');
    else {
      (ctx.diagramRefs = ctx.diagramRefs || []).push({ file, id, field: 'how.diagrams[0]', ref: h.diagrams[0], kind: 'class' });
      (ctx.diagramRefs = ctx.diagramRefs || []).push({ file, id, field: 'how.diagrams[1]', ref: h.diagrams[1], kind: 'seq' });
    }
  }
  const ex = isObj(d.example) ? d.example : null;
  if (!ex) E('example', 'missing: { intro, files, run } (AUTHORING §5)');
  else {
    unknownFields(ctx, ex, KNOWN.mcExample, { file, id, base: 'example', section: 'AUTHORING §5' });
    if (isObj(ex.run)) unknownFields(ctx, ex.run, KNOWN.run, { file, id, base: 'example.run', section: 'AUTHORING §5' });
    if (!str(ex.intro)) E('example.intro', 'missing (md): how the solution is organised');
    if (!Array.isArray(ex.files) || !ex.files.length) E('example.files', 'missing: the solution files shown on the page [{ path, label }]');
    else ex.files.forEach((f, i) => { if (!isObj(f) || !str(f.path)) E(`example.files[${i}]`, 'needs path (and label)'); else if (!str(f.label)) W(`example.files[${i}].label`, 'missing: a short label for the file tab'); });
    if (!isObj(ex.run)) E('example.run', 'missing: { cmd: "./mvnw -q -B verify", cwd: labs/mc/NN-problem/solution, compare: digits }');
    else {
      if (!str(ex.run.cmd)) E('example.run.cmd', 'missing');
      if (!str(ex.run.cwd)) E('example.run.cwd', 'missing: the solution folder');
      else {
        const lay = exampleLayoutOf(ctx, { run: ex.run });
        if (lay.error) E('example.run.cwd', lay.error);
      }
      if (ex.run.compare != null && !COMPARE.includes(ex.run.compare)) E('example.run.compare', `"${ex.run.compare}" is not one of ${list(COMPARE)}`);
      const conv = ctx.C.lessons[id] && ctx.C.lessons[id].example;
      const rec = conv ? conv.recorded : null;
      const runCmd = `node tools/run-examples.mjs --only ${id}`;
      if (!rec) E('example.run', `no recorded test output: run ${runCmd}`, 'examples');
      else if (rec.stale) E('example.run', `the recording is out of date (the solution changed since ${rec.ranAt || 'it was recorded'}); re-run ${runCmd}`, 'examples');
      else if (rec.exitCode !== (Number.isInteger(ex.run.expectExit) ? ex.run.expectExit : 0)) E('example.run', `the recorded run exited with ${rec.exitCode}; fix the solution and re-run ${runCmd}`, 'examples');
      else if (rec.summary && Array.isArray(tryit) && isObj(tryit[0]) && str(tryit[0].expect)) {
        const n = (s) => (/Tests run:\s*(\d+)/.exec(s) || [])[1];
        if (n(tryit[0].expect) && n(rec.summary) && n(tryit[0].expect) !== n(rec.summary)) W('tryit[0].expect', `says "${tryit[0].expect}" but the recorded solution run reports "${rec.summary}"`, 'examples');
      }
    }
  }
  if (Array.isArray(tryit) && tryit.length && !(isObj(tryit[0]) && tryit[0].type === 'code')) E('tryit[0]', 'the first Try it task of a machine-coding page is type: code (the timed build from the starter, AUTHORING §5)');
}

const isExecutable = (p) => { try { return (fs.statSync(p).mode & 0o111) !== 0; } catch { return false; } };
function hasFile(dir, re) {
  try {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.isDirectory()) { if (!['target', 'node_modules', '.git'].includes(ent.name) && hasFile(path.join(dir, ent.name), re)) return true; }
      else if (re.test(ent.name)) return true;
    }
  } catch { /* missing folder */ }
  return false;
}

// ---------------------------------------------------------------- modules (AUTHORING §9)
export function checkModules(ctx) {
  const { P, raw, modulesById } = ctx;
  for (const m of modulesById.values()) {
    const file = `src/content/${m.id}/module.yaml`;
    const d = raw.modules[m.id];
    if (!isObj(d)) continue;
    const E = (field, msg, rule = 'module') => ctx.error(file, m.id, field, msg, rule);
    const W = (field, msg, rule = 'module') => ctx.warn(file, m.id, field, msg, rule);
    unknownFields(ctx, d, KNOWN.module, { file, id: m.id, section: 'AUTHORING §9' });
    if (d.id !== m.id) E('id', `${d.id == null ? 'missing' : `"${d.id}"`}; ${file} has id: ${m.id}`, 'ids');
    if (d.num !== m.num) E('num', `${d.num}; course.yaml gives ${m.num}`);
    if (d.phase !== m.phase) E('phase', `${d.phase}; course.yaml gives ${m.phase}`);
    if (!str(d.title)) E('title', 'missing'); else if (d.title !== m.title) W('title', `"${d.title}" differs from course.yaml ("${m.title}")`);
    if (d.short != null && d.short !== m.short) W('short', `"${d.short}" differs from course.yaml ("${m.short}")`);
    if (!str(d.intro)) E('intro', 'missing (md): what the module teaches and why, and the SangamOne story beat');
    if (!Array.isArray(d.objectives) || d.objectives.length < 4 || d.objectives.length > 7) E('objectives', `${Array.isArray(d.objectives) ? plural(d.objectives.length, 'objective') : 'missing'}; "By the end of this module you can" has 4–7 items`);
    const ids = new Set();
    const quiz = checkQuestions(ctx, d.quiz, { file, id: m.id, field: 'quiz', ids }, { min: 10, max: 15, label: 'the module quiz (10–15 questions)' });
    const kinds = new Set(quiz.filter(isObj).map((q) => q.type).filter((t) => t && t !== 'single'));
    if (quiz.length && kinds.size < 2) E('quiz', `uses ${kinds.size ? [...kinds].join(' and ') : 'only single'} besides single; mix in at least two other types (AUTHORING §9: order, match, text, number)`, 'questions');
    if (!str(d.summary)) E('summary', 'missing (md): the one-screen summary');
    if (!Array.isArray(d.cheatsheets) || !d.cheatsheets.length) E('cheatsheets', 'missing: the ids of the module cheat sheets (BRIEF B4: each module has a cheat sheet)');
    else (ctx.cheatsheetRefs = ctx.cheatsheetRefs || []).push(...d.cheatsheets.map((c, i) => ({ file, id: m.id, field: `cheatsheets[${i}]`, ref: c })));
    checkRefs(ctx, d.references, { file, id: m.id, field: 'references', min: 2, max: 5, what: 'a module ends with 2–5 authoritative references' });
    const wantRelies = P.relies ? P.relies[m.id] : null;
    if (wantRelies) {
      if (!Array.isArray(d.relies) || d.relies.length !== wantRelies) E('relies', `${Array.isArray(d.relies) ? plural(d.relies.length, 'lesson') : 'missing'}; ${m.id} lists the ${wantRelies} earlier lessons it relies on in the LLD-first order (BRIEF A5)`);
    } else if (Array.isArray(d.relies) && d.relies.length) W('relies', `only ${Object.keys(P.relies || {}).join(', ') || 'M9'} uses relies`);
    if (Array.isArray(d.relies)) d.relies.forEach((r, i) => { if (!ctx.outline.has(r)) E(`relies[${i}]`, `"${r}" is not a lesson id`, 'refs'); });
  }
}

// ---------------------------------------------------------------- labs (AUTHORING §10)
export function checkLabs(ctx) {
  const { raw, modulesById } = ctx;
  for (const m of modulesById.values()) {
    if (!m.lab) continue;
    const page = raw.pages[m.lab];
    const file = `src/content/${m.id}/lab.yaml`;
    if (!page) {
      const d = raw.files[file];
      if (isObj(d) && d.id !== m.lab) ctx.error(file, m.lab, 'id', `"${d.id}"; ${file} has id: ${m.lab}`, 'ids');
      continue;
    }
    const d = page.data, id = m.lab;
    const E = (field, msg, rule = 'lab') => ctx.error(file, id, field, msg, rule);
    const W = (field, msg, rule = 'lab') => ctx.warn(file, id, field, msg, rule);
    unknownFields(ctx, d, KNOWN.lab, { file, id, section: 'AUTHORING §10' });
    if (d.id !== id) E('id', `${d.id == null ? 'missing' : `"${d.id}"`}; ${file} has id: ${id}`, 'ids');
    if (d.module !== m.id) E('module', `${d.module == null ? 'missing' : `"${d.module}"`}; use module: ${m.id}`);
    if (!str(d.title)) E('title', 'missing');
    if (d.minutes !== ctx.P.sessionMinutes) E('minutes', `${d.minutes == null ? 'missing' : d.minutes}; a lab is one ${ctx.P.sessionMinutes}-minute session`);
    for (const [k, what] of [['goal', 'the goal (md)'], ['setup', 'the set-up (md)'], ['expected', 'the expected output (md)'], ['verify', 'how to run verify.sh / verify.ps1 and what PASS means (md)'], ['done', 'the "done when" condition from the brief (md)'], ['cleanup', 'the clean-up (md)'], ['memory', 'the RAM the lab needs, for example "About 1.5 GB"'], ['reflection', 'one reflection question']]) if (!str(d[k])) E(k, `missing: ${what}`);
    if (!Array.isArray(d.steps) || !d.steps.length) E('steps', 'missing: at least one numbered step { title, body }');
    else d.steps.forEach((s, i) => { if (!isObj(s) || !str(s.title) || !str(s.body)) E(`steps[${i}]`, 'needs title and body (md with the exact commands)'); });
    if (!Array.isArray(d.failures) || d.failures.length !== 3) E('failures', `${Array.isArray(d.failures) ? plural(d.failures.length, 'failure') : 'missing'}; a lab lists exactly the 3 most likely failures { symptom, cause, fix }`);
    else d.failures.forEach((x, i) => { if (!isObj(x) || !str(x.symptom) || !str(x.cause) || !str(x.fix)) E(`failures[${i}]`, 'needs symptom, cause and fix'); });
    if (d.tryit != null) checkQuestions(ctx, d.tryit, { file, id, field: 'tryit', ids: new Set() }, { min: 1, label: 'tryit' });
    // Folder
    if (!str(d.dir)) { E('dir', 'missing: the lab folder, for example labs/m03-balance-and-cache'); }
    else {
      const dir = String(d.dir).replace(/\/+$/, '');
      if (!/^labs\/m\d{2}-[a-z0-9-]+$/.test(dir)) E('dir', `"${dir}" should be labs/${m.id}-short-name (AUTHORING §2)`);
      if (!ctx.isDir(dir)) E('dir', `${dir} does not exist yet: create README.md (tools/gen-lab-docs.mjs), starter/, verify.sh, verify.ps1 and expected-output.txt there (AUTHORING §10)`);
      else {
        for (const f of ['README.md', 'verify.sh', 'verify.ps1', 'expected-output.txt']) if (!ctx.exists(`${dir}/${f}`)) E('dir', `${dir}/${f} is missing${f === 'README.md' ? ': run node tools/gen-lab-docs.mjs' : ''} (AUTHORING §10)`);
        if (!ctx.isDir(`${dir}/starter`)) E('dir', `${dir}/starter/ is missing (AUTHORING §10)`);
        const code = /\.(java|xml|sql|lua|py|js|kt|gradle)$|^pom\.xml$/;
        if (ctx.isDir(`${dir}/starter`) && hasFile(path.join(ctx.root, dir, 'starter'), code) && !ctx.isDir(`${dir}/solution`)) E('dir', `${dir}/solution/ is missing; labs that involve code ship a solution (AUTHORING §10)`);
        if (ctx.exists(`${dir}/verify.sh`)) {
          const text = fs.readFileSync(path.join(ctx.root, dir, 'verify.sh'), 'utf8');
          if (!isExecutable(path.join(ctx.root, dir, 'verify.sh'))) W('dir', `${dir}/verify.sh is not executable: chmod +x it`);
          if (!/\bPASS\b/.test(text) || !/\bFAIL\b/.test(text)) W('dir', `${dir}/verify.sh should end with a line PASS or FAIL: <reason> (AUTHORING §10)`);
        }
        const compose = ['compose.yaml', 'compose.yml', 'docker-compose.yml', 'docker-compose.yaml'].find((f) => ctx.exists(`${dir}/${f}`));
        if (compose && str(d.cleanup) && !/docker compose down -v/.test(d.cleanup)) E('cleanup', `${dir}/${compose} exists, so the clean-up ends with docker compose down -v`);
        if (compose && compose !== 'compose.yaml') W('dir', `name the Compose file compose.yaml (it is ${compose})`);
      }
    }
    if (Array.isArray(d.files)) {
      d.files.forEach((p, i) => {
        if (!str(p)) { E(`files[${i}]`, 'must be a path'); return; }
        const dir = str(d.dir) ? String(d.dir).replace(/\/+$/, '') : '';
        if (!ctx.exists(p) && !(dir && ctx.exists(`${dir}/${p}`))) E(`files[${i}]`, `${p} does not exist (relative to the repository root or to ${dir || 'dir'})`);
      });
    } else if (d.files != null) E('files', 'must be a list of paths');
    if (!str(d.evidence)) ctx.add(ctx.dev ? 'warn' : 'error', file, id, 'evidence', 'missing: the verification log, for example research/runs/' + id + '.txt (BRIEF A13)', 'lab');
    else if (!ctx.exists(d.evidence)) ctx.add(ctx.dev ? 'warn' : 'error', file, id, 'evidence', `${d.evidence} does not exist yet (the lead machine's verification log, BRIEF A13)`, 'lab');
  }
}

// ---------------------------------------------------------------- reviews and checkpoints (AUTHORING §11)
export function checkClosers(ctx) {
  const { raw, modulesById, P } = ctx;
  for (const m of modulesById.values()) {
    for (const kind of ['review', 'checkpoint']) {
      if (!m[kind]) continue;
      const id = m[kind];
      const file = `src/content/${m.id}/${kind}.yaml`;
      const page = raw.pages[id];
      if (!page) {
        const d = raw.files[file];
        if (isObj(d) && d.id !== id) ctx.error(file, id, 'id', `"${d.id}"; ${file} has id: ${id}`, 'ids');
        continue;
      }
      const d = page.data;
      const E = (field, msg, rule = kind) => ctx.error(file, id, field, msg, rule);
      unknownFields(ctx, d, KNOWN[kind], { file, id, section: 'AUTHORING §11' });
      if (d.id !== id) E('id', `${d.id == null ? 'missing' : `"${d.id}"`}; ${file} has id: ${id}`, 'ids');
      if (d.module !== m.id) E('module', `${d.module == null ? 'missing' : `"${d.module}"`}; use module: ${m.id}`);
      if (!str(d.title)) E('title', 'missing');
      if (d.minutes !== P.sessionMinutes) E('minutes', `${d.minutes == null ? 'missing' : d.minutes}; a ${kind} is one ${P.sessionMinutes}-minute session`);
      const round = kind === 'review' ? 'miniround' : 'practical';
      if (kind === 'review') {
        checkQuestions(ctx, d.quiz, { file, id, field: 'quiz', ids: new Set() }, { min: 8, label: 'the review quiz (about 10: 6 from this module, 4 from earlier ones)' });
        if (d.weakest != null && typeof d.weakest !== 'boolean') E('weakest', 'must be true or false');
      } else {
        if (d.phase !== m.phase) E('phase', `${d.phase == null ? 'missing' : d.phase}; ${m.id} is in phase ${m.phase}`);
        if (!isObj(d.test)) E('test', 'missing: { minutes, questions } (the mixed test)');
        else {
          if (!num(d.test.minutes) || d.test.minutes <= 0) E('test.minutes', 'missing: the test timebox in minutes');
          checkQuestions(ctx, d.test.questions, { file, id, field: 'test.questions', ids: new Set() }, { min: 10, label: 'the checkpoint test (about 15 questions across the phase)' });
        }
      }
      const r = d[round];
      if (!isObj(r)) E(round, `missing: { title, prompt, minutes, checklist, model${kind === 'checkpoint' ? ', rubric' : ''} } (AUTHORING §11)`);
      else {
        unknownFields(ctx, r, KNOWN.round, { file, id, base: round, section: 'AUTHORING §11' });
        if (!str(r.title)) E(`${round}.title`, 'missing');
        if (!str(r.prompt)) E(`${round}.prompt`, 'missing (md): the timed task as the interviewer says it');
        if (!num(r.minutes) || r.minutes <= 0) E(`${round}.minutes`, 'missing: the timebox in minutes');
        if (!Array.isArray(r.checklist) || !r.checklist.length) E(`${round}.checklist`, 'missing: the self-review checklist');
        if (!str(r.model)) E(`${round}.model`, 'missing (md): the SDE-2 model answer shown after commit');
        if (kind === 'checkpoint') checkRubric(ctx, r.rubric, { file, id, field: `${round}.rubric` });
      }
    }
  }
}

// ---------------------------------------------------------------- banks (AUTHORING §12)
export function checkBanks(ctx) {
  const { raw, P, loaded } = ctx;
  const banks = raw.banks || {};
  const items = (name) => (banks[name] || []);
  const lvl = ctx.bankLevel;
  const modOk = (v) => ctx.modulesById.has(v);
  // Interview questions
  const qs = items('questions');
  if (!qs.length) ctx.missing('src/content/interview/', '', '', `the interview question bank is not written yet: src/content/interview/questions-*.yaml (AUTHORING §12; ${P.bank.total} questions)`, 'banks');
  const perCat = {};
  const must = new Map();
  qs.forEach(({ data: q, file }, i) => {
    const id = isObj(q) && q.id ? q.id : `questions[${i}]`;
    const E = (field, msg) => ctx.error(file, id, field, msg, 'banks');
    if (!isObj(q)) { E('', 'must be a mapping'); return; }
    if (!str(q.id)) E('id', 'missing'); else if (!/^iq-/.test(q.id)) E('id', `"${q.id}" must start with iq-`);
    if (!Object.prototype.hasOwnProperty.call(P.bank.categories, q.category)) E('category', `${q.category == null ? 'missing' : `"${q.category}"`}; use one of ${list(Object.keys(P.bank.categories))}`);
    else perCat[q.category] = (perCat[q.category] || 0) + 1;
    if (q.module != null && !modOk(q.module)) E('module', `"${q.module}" is not a module id`);
    if (q.module == null) E('module', 'missing: the module the question belongs to');
    if (!BANK_TYPES.includes(q.type)) E('type', `${q.type == null ? 'missing' : `"${q.type}"`}; use one of ${list(BANK_TYPES)}`);
    if (!LEVELS.includes(q.level)) E('level', `${q.level == null ? 'missing' : `"${q.level}"`}; use one of ${list(LEVELS)}`);
    if (!DIFFICULTY.includes(q.difficulty)) E('difficulty', `${q.difficulty == null ? 'missing' : `"${q.difficulty}"`}; use one of ${list(DIFFICULTY)}`);
    if (!FREQUENCY.includes(q.frequency)) E('frequency', `${q.frequency == null ? 'missing' : `"${q.frequency}"`}; use one of ${list(FREQUENCY)}`);
    for (const k of ['q', 'answer', 'why']) if (!str(q[k])) E(k, `missing${k === 'why' ? ': why the model answer works' : ''}`);
    if (!Array.isArray(q.followups) || q.followups.length !== 2) E('followups', `${Array.isArray(q.followups) ? plural(q.followups.length, 'follow-up') : 'missing'}; give exactly 2 { q, a }`);
    else q.followups.forEach((f, j) => { if (!isObj(f) || !str(f.q) || !str(f.a)) E(`followups[${j}]`, 'needs q and a'); });
    if (q.must != null) {
      if (!Number.isInteger(q.must) || q.must < 1 || q.must > P.bank.must) E('must', `${q.must} must be a must-include number 1–${P.bank.must} (BRIEF A10)`);
      else (must.get(q.must) || must.set(q.must, []).get(q.must)).push({ id, file });
    }
  });
  if (qs.length) {
    for (const [cat, n] of Object.entries(P.bank.categories)) if ((perCat[cat] || 0) < n) ctx.add(lvl, 'src/content/interview/', '', '', `category ${cat} has ${perCat[cat] || 0} of ${n} questions (BRIEF A10)`, 'banks');
    if (qs.length < P.bank.total) ctx.add(lvl, 'src/content/interview/', '', '', `${plural(qs.length, 'interview question')}; the bank needs at least ${P.bank.total} (BRIEF A10)`, 'banks');
    const missingMust = [];
    for (let k = 1; k <= P.bank.must; k++) if (!must.has(k)) missingMust.push(k);
    if (missingMust.length) ctx.add(lvl, 'src/content/interview/', '', '', `must-include questions missing: ${missingMust.join(', ')} (BRIEF A10 lists ${P.bank.must}; set must: <number> on each)`, 'banks');
    for (const [k, arr] of must) if (arr.length > 1) ctx.error(arr[1].file, arr[1].id, 'must', `must-include question ${k} appears ${arr.length} times (${arr.map((x) => x.id).join(', ')}); each appears exactly once`, 'banks');
  }
  // Prompts
  const ps = items('prompts');
  if (!ps.length) ctx.missing('src/content/interview/', '', '', `the prompt bank is not written yet: src/content/interview/prompts*.yaml (${P.prompts} unseen prompts, BRIEF A10)`, 'banks');
  else if (ps.length < P.prompts) ctx.add(lvl, ps[0].file, '', '', `${plural(ps.length, 'prompt')}; the mock bank needs at least ${P.prompts} (BRIEF A10)`, 'banks');
  ps.forEach(({ data: p, file }, i) => {
    const id = isObj(p) && p.id ? p.id : `prompts[${i}]`;
    const E = (field, msg) => ctx.error(file, id, field, msg, 'banks');
    if (!isObj(p)) { E('', 'must be a mapping'); return; }
    if (!str(p.id)) E('id', 'missing'); else if (!/^pr-/.test(p.id)) E('id', `"${p.id}" must start with pr-`);
    for (const k of ['title', 'prompt', 'sde2', 'senior']) if (!str(p[k])) E(k, `missing${k === 'sde2' || k === 'senior' ? `: the ${k === 'sde2' ? 'SDE-2' : 'senior'} model answer (md)` : ''}`);
    if (p.tags != null && (!Array.isArray(p.tags) || p.tags.some((t) => !str(t)))) E('tags', 'must be a list of short tags');
    if (p.estimate != null) {
      if (!isObj(p.estimate) || (!isObj(p.estimate.inputs) && !str(p.estimate.preset)) || !isObj(p.estimate.expect)) E('estimate', 'must be { inputs or preset, expect: { <output>: value } }');
      else {
        if (p.estimate.preset != null && !loaded.presets[p.estimate.preset]) E('estimate.preset', `"${p.estimate.preset}" is not a preset`);
        (ctx.estimates = ctx.estimates || []).push({ file, id, field: 'estimate', inputs: p.estimate.inputs, preset: p.estimate.preset, expect: p.estimate.expect });
      }
    }
  });
  // Drills
  const ds = items('drills');
  if (!ds.length) ctx.missing('src/content/interview/drills.yaml', '', '', `the drills are not written yet: src/content/interview/drills.yaml (at least ${P.drills}, BRIEF A10)`, 'banks');
  else if (ds.length < P.drills) ctx.add(lvl, ds[0].file, '', '', `${plural(ds.length, 'drill')}; write at least ${P.drills} (BRIEF A10)`, 'banks');
  ds.forEach(({ data: d, file }, i) => {
    const id = isObj(d) && d.id ? d.id : `drills[${i}]`;
    const E = (field, msg) => ctx.error(file, id, field, msg, 'banks');
    if (!isObj(d)) { E('', 'must be a mapping'); return; }
    if (!str(d.id)) E('id', 'missing'); else if (!/^dr-/.test(d.id)) E('id', `"${d.id}" must start with dr-`);
    for (const k of ['title', 'symptom', 'context', 'walkthrough']) if (!str(d[k])) E(k, 'missing');
    if (!num(d.minutes) || d.minutes < 5 || d.minutes > 20) E('minutes', `${d.minutes == null ? 'missing' : d.minutes}; drills take 10–15 minutes`);
    for (const k of ['questions', 'clues']) if (!Array.isArray(d[k]) || !d[k].length) E(k, 'missing: a list of inline items');
    if (!Array.isArray(d.lessons) || !d.lessons.length) E('lessons', 'missing: the lesson ids to revisit');
    else d.lessons.forEach((l, j) => { if (!ctx.outline.has(l)) E(`lessons[${j}]`, `"${l}" is not a lesson id`); });
  });
  // Glossary
  const gs = items('glossary');
  if (!gs.length) ctx.missing('src/content/reference/', '', '', `the glossary is not written yet: src/content/reference/glossary*.yaml (at least ${P.glossary} terms, BRIEF A11)`, 'banks');
  else if (gs.length < P.glossary) ctx.add(lvl, gs[0].file, '', '', `${plural(gs.length, 'glossary term')}; the glossary needs at least ${P.glossary} (BRIEF A11)`, 'banks');
  const gIds = new Set(gs.filter((g) => isObj(g.data)).map((g) => g.data.id));
  const terms = new Map();
  gs.forEach(({ data: g, file }, i) => {
    const id = isObj(g) && g.id ? g.id : `glossary[${i}]`;
    const E = (field, msg) => ctx.error(file, id, field, msg, 'banks');
    if (!isObj(g)) { E('', 'must be a mapping'); return; }
    if (!str(g.id)) E('id', 'missing');
    if (!str(g.term)) E('term', 'missing');
    else {
      const t = g.term.trim().toLowerCase();
      if (terms.has(t)) ctx.warn(file, id, 'term', `"${g.term}" is also defined as ${terms.get(t)}`, 'banks');
      else terms.set(t, id);
    }
    if (!str(g.def)) E('def', 'missing: the definition (inline)');
    if (g.module != null && !modOk(g.module)) E('module', `"${g.module}" is not a module id`);
    if (g.aliases != null && (!Array.isArray(g.aliases) || g.aliases.some((a) => !str(a)))) E('aliases', 'must be a list of strings (US spellings, abbreviations)');
    if (g.see != null) {
      if (!Array.isArray(g.see)) E('see', 'must be a list of glossary ids');
      else g.see.forEach((s, j) => { if (!gIds.has(s)) E(`see[${j}]`, `"${s}" is not a glossary id`); });
    }
  });
  // Projects
  const prs = items('projects');
  const prIds = new Set();
  prs.forEach(({ data: p, file }) => {
    const id = isObj(p) && p.id ? p.id : path.basename(file, '.yaml');
    const E = (field, msg) => ctx.error(file, id, field, msg, 'banks');
    if (!isObj(p)) { E('', 'must be a mapping'); return; }
    prIds.add(p.id);
    const want = path.basename(file).replace(/\.ya?ml$/, '');
    if (p.id !== want) E('id', `${p.id == null ? 'missing' : `"${p.id}"`}; ${file} has id: ${want}`);
    for (const k of ['title', 'problem', 'publish', 'readme']) if (!str(p[k])) E(k, 'missing');
    for (const k of ['features', 'stack', 'acceptance', 'stretch', 'bullets']) if (!Array.isArray(p[k]) || !p[k].length) E(k, 'missing: a list');
    if (!Array.isArray(p.modules) || !p.modules.length) E('modules', 'missing: the module ids the project draws on');
    else p.modules.forEach((x, j) => { if (!modOk(x)) E(`modules[${j}]`, `"${x}" is not a module id`); });
    if (!Array.isArray(p.milestones) || !p.milestones.length) E('milestones', 'missing: [{ title, items }]');
    else p.milestones.forEach((x, j) => { if (!isObj(x) || !str(x.title) || !Array.isArray(x.items) || !x.items.length) E(`milestones[${j}]`, 'needs title and items'); });
    if (!Array.isArray(p.rubric) || !p.rubric.length) E('rubric', 'missing: [{ criterion, two, four }]');
    else p.rubric.forEach((x, j) => { if (!isObj(x) || !str(x.criterion) || !str(x.two) || !str(x.four)) E(`rubric[${j}]`, 'needs criterion, two and four'); });
  });
  for (const p of P.projects || []) if (!prIds.has(p)) ctx.missing(`src/content/projects/${p}.yaml`, p, '', `project ${p.toUpperCase()} is not written yet (BRIEF A9, AUTHORING §12)`, 'banks');
  // Cheat sheets
  const css = items('cheatsheets');
  const csIds = new Set();
  if (!css.length) ctx.missing('src/content/reference/cheatsheets/', '', '', 'the cheat sheets are not written yet: src/content/reference/cheatsheets/*.yaml (BRIEF A11)', 'banks');
  css.forEach(({ data: c, file }, i) => {
    const id = isObj(c) && c.id ? c.id : `cheatsheets[${i}]`;
    const E = (field, msg) => ctx.error(file, id, field, msg, 'banks');
    if (!isObj(c)) { E('', 'must be a mapping'); return; }
    csIds.add(c.id);
    if (!str(c.id)) E('id', 'missing'); else if (!/^cs-/.test(c.id)) E('id', `"${c.id}" must start with cs-`);
    if (!str(c.title)) E('title', 'missing');
    if (!str(c.body)) E('body', 'missing (md): the sheet itself');
    if (!Array.isArray(c.modules) || !c.modules.length) E('modules', 'missing: the module ids it supports');
    else c.modules.forEach((x, j) => { if (!modOk(x)) E(`modules[${j}]`, `"${x}" is not a module id`); });
  });
  for (const r of ctx.cheatsheetRefs || []) {
    if (!csIds.has(r.ref)) ctx.add(css.length ? 'error' : ctx.bankLevel, r.file, r.id, r.field, `"${r.ref}" is not a cheat-sheet id in src/content/reference/cheatsheets/`, 'refs');
  }
  // Commands
  items('commands').forEach(({ data: c, file }, i) => {
    const id = isObj(c) && c.id ? c.id : `commands[${i}]`;
    const E = (field, msg) => ctx.error(file, id, field, msg, 'banks');
    if (!isObj(c)) { E('', 'must be a mapping'); return; }
    for (const k of ['id', 'group', 'title', 'cmd']) if (!str(c[k])) E(k, 'missing');
    if (c.lang != null && !TAB_LANGS.includes(c.lang)) E('lang', `"${c.lang}" is not one of ${list(TAB_LANGS)}`);
  });
  // Facts and sources
  const fs1 = items('facts');
  if (!fs1.length) ctx.missing('src/content/', '', '', 'no facts yet: src/content/facts*.yaml (numbers to know, AUTHORING §12)', 'banks');
  fs1.forEach(({ data: f, file }, i) => {
    const id = isObj(f) && f.id ? f.id : `facts[${i}]`;
    const E = (field, msg) => ctx.error(file, id, field, msg, 'facts');
    if (!isObj(f)) { E('', 'must be a mapping'); return; }
    for (const k of ['id', 'label', 'source', 'url', 'checked']) if (!str(f[k])) E(k, `missing${k === 'checked' ? ': the date the figure was checked (YYYY-MM-DD)' : ''}`);
    if (f.value == null || String(f.value).trim() === '') E('value', 'missing');
    for (const k of ['checked', 'published']) if (f[k] != null && !DATE_RE.test(String(f[k]))) E(k, `"${f[k]}" must be a date like 2026-12-23`);
    if (f.num != null && !num(f.num)) E('num', 'must be a plain number');
    if (f.calibration != null && typeof f.calibration !== 'boolean') E('calibration', 'must be true or false');
  });
  items('sources').forEach(({ data: s, file }, i) => {
    const id = isObj(s) && s.name ? String(s.name) : `sources[${i}]`;
    const E = (field, msg) => ctx.error(file, '', `${id}: ${field}`, msg, 'facts');
    if (!isObj(s)) { E('', 'must be a mapping'); return; }
    for (const k of ['group', 'name', 'url', 'checked']) if (!str(s[k])) E(k, 'missing');
    if (s.value == null) E('value', 'missing');
    if (s.checked != null && !DATE_RE.test(String(s.checked))) E('checked', `"${s.checked}" must be a date like 2026-12-23`);
  });
  // Presets
  const factIds = new Set(fs1.map(({ data: f }) => (isObj(f) && f.id ? String(f.id) : null)).filter(Boolean));
  items('presets').forEach(({ data: p, file }, i) => {
    const id = isObj(p) && p.id ? p.id : `presets[${i}]`;
    const E = (field, msg) => ctx.error(file, id, field, msg, 'estimates');
    if (!isObj(p)) { E('', 'must be a mapping { id, title, inputs }'); return; }
    if (!str(p.id)) E('id', 'missing');
    if (!str(p.title)) E('title', 'missing');
    if (p.inputs != null && !isObj(p.inputs)) E('inputs', 'must be a mapping of estimator inputs (MODELS.md §2)');
    if (p.checked != null && !DATE_RE.test(String(p.checked))) E('checked', `"${p.checked}" must be a date like 2026-12-23`);
    // source is shown to learners; the facts behind a preset go in fact: (one id or a list), which is never shown.
    const internal = str(p.source) ? /\b[\w./-]+\.ya?ml\b|src\/content\/\S*/i.exec(p.source) : null;
    if (internal) E('source', `names an internal file ("${internal[0]}"); learners see this text: keep the public source and put the fact ids in fact: [ids]`);
    if (p.fact != null) {
      const ids = Array.isArray(p.fact) ? p.fact : [p.fact];
      if (!ids.length || ids.some((f) => !str(f))) E('fact', 'must be a fact id or a list of fact ids (src/content/facts*.yaml)');
      else for (const f of ids) if (fs1.length && !factIds.has(String(f))) E('fact', `"${f}" is not a fact id in src/content/facts*.yaml`);
    }
    if (p.ask != null) {
      if (!Array.isArray(p.ask) || p.ask.some((a) => !str(a))) E('ask', 'must be a list of estimator output names');
      else p.ask.forEach((a, j) => (ctx.estimateAsks = ctx.estimateAsks || []).push({ file, id, field: `ask[${j}]`, ask: a, inputs: p.inputs }));
    }
  });
  // Interview meta and calibration
  const meta = (ctx.C && ctx.C.interview) || {};
  for (const k of P.interview || []) {
    const v = meta[k];
    const where = { formats: 'formats.yaml (the mock formats, BRIEF A10)', hldRubric: 'rubric.yaml, key hldRubric (BRIEF A10)', mcRubric: 'rubric.yaml, key mcRubric (BRIEF A10)', behavioural: 'behavioural.yaml (STAR story prompts)', companies: 'companies.yaml (interview formats by company)' }[k] || `${k}.yaml`;
    if (v == null || (Array.isArray(v) && !v.length) || (isObj(v) && !Object.keys(v).length)) ctx.missing('src/content/interview/', '', k, `COURSE.interview.${k} is not written yet: src/content/interview/${where}`, 'banks');
  }
  const cal = (banks.calibration || [])[0];
  if (!cal) ctx.missing('src/content/reference/calibration.yaml', 'calibration', '', 'the level-calibration page is not written yet (BRIEF A11)', 'banks');
  else if (isObj(cal.data)) {
    const c = cal.data;
    for (const k of ['prompt', 'intro']) if (!str(c[k])) ctx.error(cal.file, 'calibration', k, 'missing (md)', 'banks');
    if (!isObj(c.answers)) ctx.error(cal.file, 'calibration', 'answers', 'missing: { sde1, sde2, senior }', 'banks');
    else for (const k of ['sde1', 'sde2', 'senior']) if (!str(c.answers[k])) ctx.error(cal.file, 'calibration', `answers.${k}`, 'missing (md)', 'banks');
  }
}

// ---------------------------------------------------------------- ids (AUTHORING §2)
export function checkIds(ctx) {
  const { raw } = ctx;
  const seen = new Map();   // id → { kind, file }
  const note = (id, kind, file) => {
    if (id == null || id === '') return;
    const sid = String(id);
    if (!ID_RE.test(sid)) ctx.error(file, sid, 'id', `"${sid}" must be lower case letters, digits and hyphens (AUTHORING §2)`, 'ids');
    const prev = seen.get(sid);
    if (prev) ctx.error(file, sid, 'id', `duplicate id "${sid}": this ${kind} has the same id as the ${prev.kind} in ${prev.file}; ids are unique across the course`, 'ids');
    else seen.set(sid, { kind, file });
  };
  for (const m of ctx.modulesById.values()) note(m.id, 'module', 'src/content/course.yaml');
  for (const [id] of ctx.outline) note(id, 'lesson', ctx.pageFile(id));
  for (const m of ctx.modulesById.values()) for (const k of ['lab', 'review', 'checkpoint']) if (m[k]) note(m[k], k, ctx.pageFile(m[k]));
  const kinds = { questions: 'interview question', prompts: 'prompt', drills: 'drill', diagrams: 'diagram', glossary: 'glossary term', cheatsheets: 'cheat sheet', presets: 'preset', projects: 'project' };
  for (const [bank, kind] of Object.entries(kinds)) for (const { data, file } of raw.banks[bank] || []) {
    if (!isObj(data)) continue;
    if (data.id == null && bank === 'diagrams') { ctx.error(file, '', 'diagrams', 'a diagram without id: give it an id that starts with the page id (DIAGRAMS.md §1)', 'diagrams'); continue; }
    note(data.id, kind, file);
  }
  // Facts ({{fact:…}}) and commands (#/commands#id) have their own namespaces: unique within the kind.
  for (const [bank, kind] of [['facts', 'fact'], ['commands', 'command']]) {
    const own = new Map();
    for (const { data, file } of raw.banks[bank] || []) {
      if (!isObj(data) || data.id == null) continue;
      const sid = String(data.id);
      if (!ID_RE.test(sid)) ctx.error(file, sid, 'id', `"${sid}" must be lower case letters, digits and hyphens (AUTHORING §2)`, 'ids');
      if (own.has(sid)) ctx.error(file, sid, 'id', `duplicate ${kind} id "${sid}" (also in ${own.get(sid)})`, 'ids');
      else own.set(sid, file);
    }
  }
}

// ---------------------------------------------------------------- recordings
export function checkRecordings(ctx) {
  const dir = path.join(ctx.root, 'generated', 'examples');
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const pageId = f.replace(/\.json$/, '');
    const file = `generated/examples/${f}`;
    const page = ctx.C.lessons[pageId];
    let rec;
    try { rec = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; /* reported by the loader */ }
    if (!page) { if (!ctx.raw.pages[pageId] && !ctx.outline.has(pageId)) ctx.warn(file, pageId, '', `recording for "${pageId}", which is not a lesson page; delete the file`, 'examples'); continue; }
    const runnable = new Set(((page.example && page.example.tabs) || []).filter((t) => t && (t.run || t.commands)).map((t) => t.id));
    if (page.kind === 'mc' && page.example && page.example.run) runnable.add('run');
    for (const k of Object.keys(rec || {})) if (!runnable.has(k)) ctx.warn(file, pageId, k, `recorded output for "${k}", which is no longer a runnable tab on ${pageId}; re-run node tools/run-examples.mjs --only ${pageId} to prune it`, 'examples');
  }
}

