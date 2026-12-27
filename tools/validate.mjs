#!/usr/bin/env node
// Content validator. Fails (exit 1) on structural errors; prints warnings for softer issues.
//   node tools/validate.mjs                 validate everything that exists (drafting mode)
//   node tools/validate.mjs --module m03    validate one module (plus shared checks)
//   node tools/validate.mjs --part interview|saa|reference|projects|pages|facts
//   node tools/validate.mjs --final         strict: every collection, count, output and price must be present
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadContent, ROOT, walk } from './load-content.mjs';

const require = createRequire(import.meta.url);
const PlanCore = require('../src/lib/plan.js');
const Tokens = require('../src/lib/tokens.js');
const { CATALOG } = require('../src/lib/widget-catalog.js');

const args = process.argv.slice(2);
const FINAL = args.includes('--final');
const QUIET = args.includes('--quiet');
const onlyModule = argVal('--module');
const onlyPart = argVal('--part');
function argVal(name) { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; }

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
// (load errors are pushed right after loading, below)
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

let C;
try {
  C = loadContent({ strict: FINAL });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
for (const le of C._loadErrors || []) {
  const mod = (/src\/content\/(m\d\d)/.exec(le.file) || [])[1];
  errors.push(`${mod ? `module ${mod}` : 'load'} (${le.file}): ${le.message}`);
}

// ---------------------------------------------------------------- expectations
const EXPECT = {
  m01: { lessons: 5, sessions: 6, folder: 'labs/m01-baseline' },
  m02: { lessons: 7, sessions: 10, review: true, checkpoint: true, folder: 'labs/m02-permissions' },
  m03: { lessons: 7, sessions: 8, review: true, folder: 'labs/m03-vpc' },
  m04: { lessons: 5, sessions: 5, folder: 'labs/m04-edge' },
  m05: { lessons: 5, sessions: 7, review: true, checkpoint: true, folder: 'labs/m05-asg' },
  m06: { lessons: 6, sessions: 7, folder: 'labs/m06-images' },
  m07: { lessons: 9, sessions: 10, checkpoint: true, folder: 'labs/m07-data' },
  m08: { lessons: 7, sessions: 7, folder: 'labs/m08-orders-api' },
  m09: { lessons: 5, sessions: 6, review: true, folder: 'labs/m09-events' },
  m10: { lessons: 4, sessions: 4, folder: 'labs/m10-containers' },
  m11: { lessons: 5, sessions: 7, checkpoint: true, folder: 'labs/m11-cdk' },
  m12: { lessons: 4, sessions: 5, review: true, folder: 'labs/m12-observability' },
  m13: { lessons: 7, sessions: 8, checkpoint: true, folder: 'labs/m13-dr-drill' }
};
const THIRTY = new Set(['3.6', '3.7', '4.4', '4.5', '5.2', '5.3', '7.3', '7.4', '8.5', '8.6', '9.3', '9.4', '10.3', '10.4', '12.3', '12.4', '13.6', '13.7']);
const PHASE_OF = { m01: 1, m02: 1, m03: 2, m04: 2, m05: 2, m06: 3, m07: 3, m08: 4, m09: 4, m10: 4, m11: 4, m12: 5, m13: 5 };
const LABELS = new Set(['Core', 'High priority', 'Good to know']);
const ENVS = new Set(['emulator', 'bash', 'python', 'java', 'node']);
const SAA_TASKS = ['1.1', '1.2', '1.3', '2.1', '2.2', '3.1', '3.2', '3.3', '3.4', '3.5', '4.1', '4.2', '4.3', '4.4'];
const IV_CATS = { iam: 30, network: 30, compute: 15, storage: 15, database: 20, serverless: 20, 'containers-iac': 15, operations: 15, architecture: 15 };
const CHEATSHEETS = ['iam', 'vpc', 'ec2', 's3', 'db-select', 'dynamodb', 'lambda-apigw', 'messaging', 'dr', 'cost-traps', 'cli'];
const REQUIRED_PAGES = ['never-leave-running', 'free-plan', 'adr-template'];

// ---------------------------------------------------------------- helpers
const ids = new Map();
function claimId(id, where) {
  if (!id || typeof id !== 'string') { err(where, 'missing id'); return; }
  if (ids.has(id)) err(where, `duplicate id "${id}" (also at ${ids.get(id)})`);
  else ids.set(id, where);
}
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isArr = (v) => Array.isArray(v) && v.length > 0;
function needStr(obj, key, where) { if (!isStr(obj && obj[key])) err(where, `missing or empty "${key}"`); }
function needArr(obj, key, where, min = 1) {
  const v = obj && obj[key];
  if (!Array.isArray(v) || v.length < min) err(where, `"${key}" needs at least ${min} item(s), found ${Array.isArray(v) ? v.length : 'none'}`);
}
function sentences(md) { return (md || '').replace(/`[^`]*`/g, 'x').split(/[.!?](\s|$)/).filter((s) => s && s.trim().length > 3).length; }
function isUrl(u) { return typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u); }

const validLessonIds = new Set();
const lessonIdsAll = new Set();
for (const m of C.modules) for (const l of m.lessons || []) lessonIdsAll.add(l.id);

// ---------------------------------------------------------------- blocks and markdown
function checkMd(str, where) {
  if (typeof str !== 'string') return;
  for (const t of Tokens.find(str)) {
    if (t.kind === 'price') {
      if (!C.facts.prices[t.arg]) (FINAL ? err : warn)(where, `unknown price id {{price:${t.arg}}}`);
    } else if (t.kind === 'cost') {
      try { Tokens.evalCost(t.arg, C.facts.prices); } catch (e) { (FINAL ? err : warn)(where, e.message); }
    } else if (t.kind === 'fact') {
      if (Tokens.getFact(C.facts, t.arg) === undefined) (FINAL ? err : warn)(where, `unknown fact {{fact:${t.arg}}}`);
    } else if (t.kind === 'lesson') {
      if (!lessonIdsAll.has(t.arg)) (FINAL ? err : warn)(where, `unknown lesson {{lesson:${t.arg}}}`);
    } else if (t.kind === 'term') {
      if (C.glossary.length && !C.glossary.some((g) => g.term.toLowerCase() === t.arg.toLowerCase() || (g.aka || []).some((a) => a.toLowerCase() === t.arg.toLowerCase()))) {
        (FINAL ? err : warn)(where, `unknown glossary term {{term:${t.arg}}}`);
      }
    }
  }
  const linkRe = /\]\((#\/[^)\s]+)\)/g;
  let m;
  while ((m = linkRe.exec(str))) {
    const hash = m[1];
    const lm = /^#\/learn\/(m\d\d)\/l(\d+)$/.exec(hash);
    if (lm && !lessonIdsAll.has(`${lm[1]}-l${lm[2]}`)) (FINAL ? err : warn)(where, `internal link to missing lesson ${hash}`);
  }
  if (/\]\(http:\/\//.test(str)) warn(where, 'link uses http://, prefer https://');
}

function checkDiagram(d, where) {
  needStr(d, 'title', where);
  needStr(d, 'desc', where);
  const kind = d.kind || 'grid';
  if (kind === 'grid') {
    if (!(d.w > 0 && d.h > 0)) err(where, 'grid diagram needs w and h (cells)');
    const nodeIds = new Set();
    for (const [i, n] of (d.nodes || []).entries()) {
      const w = `${where}.nodes[${i}]`;
      if (!isStr(n.id)) err(w, 'node needs id');
      if (nodeIds.has(n.id)) err(w, `duplicate node id ${n.id}`);
      nodeIds.add(n.id);
      if (!isStr(n.label)) err(w, 'node needs label');
      if (!Array.isArray(n.at) || n.at.length !== 2 || n.at[0] < 0 || n.at[1] < 0 || n.at[0] >= d.w || n.at[1] >= d.h) err(w, `node "at" must be [col,row] inside the ${d.w}x${d.h} grid`);
    }
    if (!isArr(d.nodes)) err(where, 'grid diagram needs nodes');
    for (const [i, e] of (d.edges || []).entries()) {
      if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) err(`${where}.edges[${i}]`, `edge references unknown node ${e.from} -> ${e.to}`);
    }
    for (const [i, g] of (d.groups || []).entries()) {
      const ok = Array.isArray(g.from) && Array.isArray(g.to) && g.from[0] <= g.to[0] && g.from[1] <= g.to[1] && g.to[0] < d.w && g.to[1] < d.h && g.from[0] >= 0 && g.from[1] >= 0;
      if (!ok) err(`${where}.groups[${i}]`, 'group needs from/to cell ranges inside the grid');
      if (!isStr(g.label)) err(`${where}.groups[${i}]`, 'group needs label');
    }
  } else if (kind === 'sequence') {
    if (!isArr(d.actors)) err(where, 'sequence diagram needs actors');
    for (const [i, s] of (d.steps || []).entries()) {
      const n = (d.actors || []).length;
      if (s.note !== undefined) { if (!isStr(s.note) || !(s.at >= 0 && s.at < n)) err(`${where}.steps[${i}]`, 'note needs text and an actor index "at"'); continue; }
      if (!(s.from >= 0 && s.from < n && s.to >= 0 && s.to < n)) err(`${where}.steps[${i}]`, 'step from/to must be actor indexes');
      if (!isStr(s.label)) err(`${where}.steps[${i}]`, 'step needs label');
    }
    if (!isArr(d.steps)) err(where, 'sequence diagram needs steps');
  } else if (kind === 'stack') {
    if (!isArr(d.columns)) err(where, 'stack diagram needs columns');
    for (const [i, c] of (d.columns || []).entries()) {
      if (!isStr(c.title)) err(`${where}.columns[${i}]`, 'column needs title');
      if (!isArr(c.layers)) err(`${where}.columns[${i}]`, 'column needs layers');
    }
  } else {
    err(where, `unknown diagram kind "${kind}"`);
  }
}

// Tokens and internal links (checkMd) in every text field of one item, at any depth: question and answer,
// follow-ups, hints, checklists, rubric levels, list items, titles. Ids, URLs, code and run specs are not
// text; keys listed in skip hold blocks that checkBlocks already checks (or options that checkOptions does).
// Placeholders and spelling are checked for every string of the course by checkPlaceholders and checkSpelling.
const NOT_TEXT = new Set(['id', 'url', 'src', 'code', 'cmd', 'run', 'setup', 'normalize', 'accept', 'lang']);
function checkText(item, where, skip = []) {
  walkStrings(item, (v, trail) => {
    if (skip.includes(trail[0]) || trail.some((t) => NOT_TEXT.has(t))) return;
    checkMd(v, `${where}.${trail.join('.')}`);
  });
}

function checkWidgetRef(b, where) {
  const w = CATALOG[b.widget];
  if (!w) { err(where, `unknown widget "${b.widget}"`); return; }
  if (b.preset && !w.presets[b.preset]) warn(where, `widget ${b.widget} has no preset "${b.preset}" in src/lib/widget-catalog.js`);
}

const runIds = new Map();
function checkRunnable(obj, where, { allowFile = false } = {}) {
  if (!isStr(obj.code)) err(where, 'code block needs "code"');
  if (!isStr(obj.lang)) err(where, 'code block needs "lang"');
  const has = ['run', 'illustrative', 'file'].filter((k) => obj[k] !== undefined && obj[k] !== false);
  if (has.length === 0) err(where, 'code must declare run (executed), illustrative: "<reason>" (not run) or file: "<name>" (written for a run in the same example)');
  if (obj.file !== undefined && !allowFile) err(where, '"file" is only allowed in example tabs or lab steps that also contain a run');
  if (obj.illustrative !== undefined && !isStr(obj.illustrative)) err(where, 'illustrative must be a non-empty reason string');
  if (obj.run) {
    const r = obj.run;
    if (!isStr(r.id)) err(where, 'run needs id');
    else if (runIds.has(r.id)) err(where, `duplicate run id ${r.id} (also at ${runIds.get(r.id)})`);
    else runIds.set(r.id, where);
    if (!ENVS.has(r.env)) err(where, `run.env must be one of ${[...ENVS].join(', ')}`);
    if (r.cwd && !fs.existsSync(path.join(ROOT, r.cwd))) err(where, `run.cwd ${r.cwd} does not exist`);
    const out = C.outputs[r.id];
    if (!out) (FINAL ? err : warn)(where, `no captured output for run ${r.id} (run: node tools/run-examples.mjs --only ${r.id})`);
    else {
      const want = r.expectExit === undefined ? 0 : r.expectExit;
      if (out.exit !== want && !(want === 'nonzero' && out.exit !== 0)) err(where, `run ${r.id} exited ${out.exit}, expected ${want}`);
    }
  }
}

function checkBlocks(blocks, where, opts = {}) {
  if (typeof blocks === 'string') { checkMd(blocks, where); return; }
  if (!Array.isArray(blocks)) { err(where, 'expected Markdown string or array of blocks'); return; }
  if (blocks.length === 0 && !opts.allowEmpty) err(where, 'empty block list');
  blocks.forEach((b, i) => {
    const w = `${where}[${i}]`;
    if (typeof b === 'string') { checkMd(b, w); return; }
    if (!b || typeof b !== 'object') { err(w, 'block must be a string or object'); return; }
    switch (b.type) {
      case 'md': needStr(b, 'md', w); checkMd(b.md, w); break;
      case 'diagram': checkDiagram(b, w); break;
      case 'table':
        if (!isArr(b.head)) err(w, 'table needs head');
        if (!isArr(b.rows)) err(w, 'table needs rows');
        for (const [ri, r] of (b.rows || []).entries()) {
          if (!Array.isArray(r) || r.length !== (b.head || []).length) err(`${w}.rows[${ri}]`, `row has ${Array.isArray(r) ? r.length : 0} cells, head has ${(b.head || []).length}`);
          (r || []).forEach((c) => checkMd(String(c), w));
        }
        break;
      case 'callout':
        if (!['tip', 'warn', 'interview', 'prod', 'note', 'cost'].includes(b.kind)) err(w, 'callout kind must be tip|warn|interview|prod|note|cost');
        needStr(b, 'md', w); checkMd(b.md, w); break;
      case 'code': checkRunnable(b, w); break;
      case 'widget': checkWidgetRef(b, w); break;
      case 'steps': needArr(b, 'items', w); (b.items || []).forEach((s) => checkMd(s, w)); break;
      case 'example': checkExample(b, w); break;
      default: err(w, `unknown block type "${b.type}"`);
    }
  });
}

function checkExample(ex, where) {
  if (ex.intro) checkMd(ex.intro, where);
  if (ex.after) checkMd(ex.after, where);
  if (!isArr(ex.tabs)) { err(where, 'example needs tabs'); return; }
  let hasRun = false;
  ex.tabs.forEach((t, i) => {
    const w = `${where}.tabs[${i}]`;
    needStr(t, 'label', w);
    checkRunnable(t, w, { allowFile: true });
    if (t.run) hasRun = true;
  });
  if (ex.tabs.some((t) => t.file) && !hasRun) err(where, 'tabs with "file" need a run tab in the same example');
}

// ---------------------------------------------------------------- questions and tasks
function checkOptions(opts, where, { multi }) {
  if (!Array.isArray(opts) || opts.length < 3) { err(where, 'needs at least 3 options'); return; }
  const correct = opts.filter((o) => o.correct === true).length;
  if (!multi && correct !== 1) err(where, `single-answer question needs exactly 1 correct option, found ${correct}`);
  if (multi && correct < 2) err(where, `multiple-answer question needs at least 2 correct options, found ${correct}`);
  opts.forEach((o, i) => {
    if (!isStr(o.text)) err(`${where}.options[${i}]`, 'option needs text');
    if (!isStr(o.why)) err(`${where}.options[${i}]`, 'option lacks an explanation ("why")');
    checkMd(o.text, where); checkMd(o.why, where);
  });
}

function checkQuestion(q, where, { requireId = true } = {}) {
  if (requireId) claimId(q.id, where);
  needStr(q, 'stem', where);
  checkMd(q.stem, where);
  switch (q.type) {
    case 'single': checkOptions(q.options, where, { multi: false }); break;
    case 'multi': checkOptions(q.options, where, { multi: true }); break;
    case 'order':
      if (!Array.isArray(q.items) || q.items.length < 3) err(where, 'order question needs at least 3 items (in the correct order)');
      needStr(q, 'explain', where); break;
    case 'match':
      if (!Array.isArray(q.pairs) || q.pairs.length < 3) err(where, 'match question needs at least 3 pairs');
      (q.pairs || []).forEach((p, i) => { if (!isStr(p.left) || !isStr(p.right)) err(`${where}.pairs[${i}]`, 'pair needs left and right'); });
      needStr(q, 'explain', where); break;
    case 'short':
      if (!isArr(q.accept)) err(where, 'short question needs accept (list of accepted answers; prefix "re:" for a regular expression)');
      needStr(q, 'explain', where); break;
    default: err(where, `unknown question type "${q.type}"`);
  }
  if (q.explain) checkMd(q.explain, where);
}

function checkTask(t, where) {
  needStr(t, 'prompt', where);
  checkMd(t.prompt, where);
  switch (t.type) {
    case 'mcq': case 'predict':
      if (t.code) { if (!isStr(t.lang)) err(where, 'task code needs lang'); }
      checkOptions(t.options, where, { multi: !!t.multi }); break;
    case 'fill':
      if (!isArr(t.answers)) err(where, 'fill task needs answers (one array of accepted variants per blank)');
      needStr(t, 'explain', where); break;
    case 'order':
      if (!Array.isArray(t.items) || t.items.length < 3) err(where, 'order task needs at least 3 items');
      needStr(t, 'explain', where); break;
    case 'command':
      if (!isArr(t.accept)) err(where, 'command task needs accept (exact strings or "re:" regexes)');
      needStr(t, 'model', where); needStr(t, 'explain', where); break;
    case 'open':
      if (!isArr(t.checklist)) err(where, 'open task needs a self-check checklist');
      needStr(t, 'model', where); checkMd(t.model, where); break;
    case 'widget':
      checkWidgetRef(t, where);
      if (!isStr(t.model) && !isArr(t.checklist)) err(where, 'widget task needs model (what the learner should find) or checklist');
      break;
    default: err(where, `unknown try-it type "${t.type}"`);
  }
}

// ---------------------------------------------------------------- lessons, labs, modules
function checkLesson(l, m, where) {
  claimId(l.id, where);
  validLessonIds.add(l.id);
  if (!new RegExp(`^${m.id}-l\\d+$`).test(l.id || '')) err(where, `lesson id must look like ${m.id}-l1`);
  needStr(l, 'num', where); needStr(l, 'title', where);
  if (l.minutes !== 60 && l.minutes !== 30) err(where, 'minutes must be 60 or 30');
  if (THIRTY.has(l.num) && l.minutes !== 30) err(where, `lesson ${l.num} is a 30-minute lesson in the syllabus`);
  if (!THIRTY.has(l.num) && l.minutes === 30) err(where, `lesson ${l.num} is a 60-minute lesson in the syllabus`);
  if (!LABELS.has(l.label)) err(where, 'label must be Core, High priority or Good to know');
  if (!Array.isArray(l.prereqs)) err(where, 'prereqs must be an array (may be empty)');
  if (!Array.isArray(l.exam)) err(where, 'exam must be an array of SAA task ids (may be empty)');
  else l.exam.forEach((t) => { if (!SAA_TASKS.includes(t)) err(where, `unknown SAA task "${t}"`); });
  // 2 in simple words
  needStr(l, 'simple', where); checkMd(l.simple, `${where}.simple`);
  const sc = sentences(l.simple); if (sc < 2 || sc > 5) warn(`${where}.simple`, `"In simple words" should be 2–4 sentences (found about ${sc})`);
  // 3 analogy
  if (!l.analogy || !isStr(l.analogy.text) || !isStr(l.analogy.limit)) err(where, 'analogy needs text and limit (where the analogy stops being accurate)');
  else { checkMd(l.analogy.text, where); checkMd(l.analogy.limit, where); }
  // 4 how it works
  if (!l.how) err(where, 'missing "how" (How it works)'); else checkBlocks(l.how, `${where}.how`);
  // 5 worked example(s)
  if (!isArr(l.examples)) err(where, 'needs examples (at least one worked example)');
  else l.examples.forEach((ex, i) => checkExample(ex, `${where}.examples[${i}]`));
  // 6 try it
  if (!isArr(l.tryIt)) err(where, 'needs tryIt (at least one task)');
  else l.tryIt.forEach((t, i) => checkTask(t, `${where}.tryIt[${i}]`));
  // 7 mistakes
  if (!Array.isArray(l.mistakes) || l.mistakes.length < 2) err(where, 'needs at least 2 common mistakes');
  else l.mistakes.forEach((x, i) => { if (!isStr(x.mistake) || !isStr(x.fix)) err(`${where}.mistakes[${i}]`, 'mistake needs mistake and fix'); else { checkMd(x.mistake, where); checkMd(x.fix, where); } });
  // 8 in production
  if (!l.production) err(where, 'missing production (In production)'); else checkBlocks(l.production, `${where}.production`);
  // 9 go deeper
  if (!l.deeper) err(where, 'missing deeper (Go deeper)'); else checkBlocks(l.deeper, `${where}.deeper`);
  // 10 interview
  if (!l.interview || !isStr(l.interview.answer)) err(where, 'interview needs answer');
  else {
    checkMd(l.interview.answer, where);
    const words = l.interview.answer.split(/\s+/).length;
    if (words < 60 || words > 170) warn(`${where}.interview`, `spoken answer should take 30–45 s (about 75–130 words), found ${words} words`);
    if (!Array.isArray(l.interview.followups) || l.interview.followups.length < 2) err(where, 'interview needs 2 follow-ups');
    else l.interview.followups.forEach((f, i) => { if (!isStr(f.q) || !isStr(f.a)) err(`${where}.interview.followups[${i}]`, 'follow-up needs q and a'); });
  }
  // 11 quick recall
  if (!l.recall || !isStr(l.recall.line)) err(where, 'recall needs line');
  if (!l.recall || !Array.isArray(l.recall.cards) || l.recall.cards.length < 2 || l.recall.cards.length > 4) err(where, 'recall needs 2–4 flashcards');
  else l.recall.cards.forEach((c, i) => { if (!isStr(c.front) || !isStr(c.back)) err(`${where}.recall.cards[${i}]`, 'flashcard lacks a side'); });
  if (!Array.isArray(l.quick) || l.quick.length !== 3) err(where, 'needs exactly 3 quick questions');
  else l.quick.forEach((q, i) => checkQuestion(q, `${where}.quick[${i}]`));
  // 12 references
  if (!Array.isArray(l.refs) || l.refs.length < 1 || l.refs.length > 3) err(where, 'needs 1–3 official references');
  else l.refs.forEach((r, i) => { if (!isStr(r.title) || !isUrl(r.url)) err(`${where}.refs[${i}]`, 'reference needs title and https url'); });
}

function checkLab(lab, m, where) {
  claimId(lab.id, where);
  if (lab.id !== `${m.id}-lab`) err(where, `lab id must be ${m.id}-lab`);
  ['title', 'goal', 'done', 'reflection', 'folder', 'ran'].forEach((k) => needStr(lab, k, where));
  if (lab.minutes !== 60) err(where, 'lab minutes must be 60');
  if (!lab.billing || typeof lab.billing.hourly !== 'boolean') err(where, 'billing.hourly (true/false) is required');
  else if (lab.billing.hourly && (!isStr(lab.billing.warning) || !(lab.billing.timerMinutes > 0))) err(where, 'hourly-billed labs need billing.warning and billing.timerMinutes');
  if (!lab.setup) err(where, 'missing setup'); else checkBlocks(lab.setup, `${where}.setup`);
  if (!Array.isArray(lab.steps) || lab.steps.length < 3) err(where, 'needs at least 3 steps');
  else lab.steps.forEach((s, i) => {
    const w = `${where}.steps[${i}]`;
    needStr(s, 'title', w);
    if (s.md) checkMd(s.md, w);
    if (s.code) checkRunnable(s.code, `${w}.code`, { allowFile: true });
    if (s.expect) checkMd(s.expect, w);
    if (!s.md && !s.code) err(w, 'step needs md or code');
  });
  if (!lab.verify || !lab.verify.code) err(where, 'verify needs code (the verify.sh call)'); else checkRunnable(lab.verify.code, `${where}.verify.code`);
  if (!Array.isArray(lab.failures) || lab.failures.length !== 3) err(where, 'needs exactly 3 likely failures with fixes');
  else lab.failures.forEach((f, i) => ['symptom', 'cause', 'fix'].forEach((k) => needStr(f, k, `${where}.failures[${i}]`)));
  if (!lab.cleanup || !lab.cleanup.code) err(where, 'cleanup needs code'); else checkRunnable(lab.cleanup.code, `${where}.cleanup.code`);
  if (!lab.cost || !Array.isArray(lab.cost.items)) err(where, 'cost needs items [{ price | usd, qty, unit, note }]');
  else lab.cost.items.forEach((it, i) => {
    const w = `${where}.cost.items[${i}]`;
    needStr(it, 'label', w);
    if (it.price && !C.facts.prices[it.price]) (FINAL ? err : warn)(w, `unknown price id ${it.price}`);
    if (!it.price && typeof it.usdPerHour !== 'number' && typeof it.usdOnce !== 'number') err(w, 'cost item needs price (id), usdPerHour or usdOnce');
    if (it.price && typeof it.qty !== 'number') err(w, 'cost item with price needs qty (units per hour of running time, or per lab for usage prices)');
  });
  if (lab.folder) {
    const dir = path.join(ROOT, lab.folder);
    if (!fs.existsSync(dir)) err(where, `lab folder ${lab.folder} does not exist`);
    else ['verify.sh', 'cleanup.sh', 'starter', 'solution'].forEach((f) => { if (!fs.existsSync(path.join(dir, f))) err(where, `lab folder is missing ${f}`); });
    const exp = EXPECT[m.id];
    if (exp && exp.folder !== lab.folder) err(where, `lab folder must be ${exp.folder}`);
  }
}

function checkReview(r, m, where) {
  claimId(r.id, where);
  if (r.id !== `${m.id}-review`) err(where, `review id must be ${m.id}-review`);
  needStr(r, 'title', where);
  if (!isArr(r.covers)) err(where, 'review needs covers (module ids)');
  if (!isArr(r.steps)) err(where, 'review needs steps');
  (r.steps || []).forEach((s) => checkMd(s, where));
  if (!r.quiz || !(r.quiz.count >= 10)) err(where, 'review needs quiz.count (12)');
  if (r.extra) checkBlocks(r.extra, `${where}.extra`);
}

function checkCheckpoint(cp, m, where) {
  claimId(cp.id, where);
  if (cp.id !== `${m.id}-checkpoint`) err(where, `checkpoint id must be ${m.id}-checkpoint`);
  needStr(cp, 'title', where);
  if (m.id === 'm13') {
    if (cp.exam !== 'exam1' && cp.exam !== 'exam2') err(where, 'm13 checkpoint needs exam: "exam1" or "exam2"');
    if (!isStr(cp.mock)) err(where, 'm13 checkpoint needs mock (a mock interview id)');
  } else {
    if (!Array.isArray(cp.test) || cp.test.length !== 20) err(where, `checkpoint test needs 20 questions, found ${(cp.test || []).length}`);
    else cp.test.forEach((q, i) => checkQuestion(q, `${where}.test[${i}]`));
  }
  if (!cp.practical) err(where, 'checkpoint needs practical');
  else {
    ['title', 'brief', 'model'].forEach((k) => needStr(cp.practical, k, `${where}.practical`));
    needArr(cp.practical, 'checklist', `${where}.practical`);
    checkMd(cp.practical.brief, where); checkMd(cp.practical.model, where);
    if (cp.practical.steps) checkBlocks(cp.practical.steps, `${where}.practical.steps`);
  }
}

function checkModule(m) {
  const where = `module ${m.id}`;
  if (m._stub) err(where, 'only later parts of this split module are loaded; the file that calls COURSE.addModule is missing or failed to load');
  claimId(m.id, where);
  const exp = EXPECT[m.id];
  if (!exp) { err(where, 'unknown module id (expected m01–m13)'); return; }
  if (m.phase !== PHASE_OF[m.id]) err(where, `phase must be ${PHASE_OF[m.id]}`);
  ['title', 'intro', 'summary'].forEach((k) => needStr(m, k, where));
  checkMd(m.intro, where); checkMd(m.summary, where);
  if (!Array.isArray(m.objectives) || m.objectives.length < 3) err(where, 'needs at least 3 objectives');
  const lessons = m.lessons || [];
  if (lessons.length !== exp.lessons) err(where, `needs ${exp.lessons} lessons, found ${lessons.length}`);
  lessons.forEach((l, i) => checkLesson(l, m, `${m.id}.lessons[${i}] (${l.id || '?'})`));
  if (!m.lab) err(where, 'missing lab'); else checkLab(m.lab, m, `${m.id}.lab`);
  if (exp.review && !m.review) err(where, 'missing weekly review');
  if (!exp.review && m.review) err(where, 'this module has no weekly review in the syllabus');
  if (m.review) checkReview(m.review, m, `${m.id}.review`);
  if (exp.checkpoint && !m.checkpoint) err(where, 'missing checkpoint');
  if (!exp.checkpoint && m.checkpoint) err(where, 'this module has no checkpoint in the syllabus');
  if (m.checkpoint) checkCheckpoint(m.checkpoint, m, `${m.id}.checkpoint`);
  if (!Array.isArray(m.quiz) || m.quiz.length < 10 || m.quiz.length > 15) err(where, `module quiz needs 10–15 questions, found ${(m.quiz || []).length}`);
  else {
    m.quiz.forEach((q, i) => checkQuestion(q, `${m.id}.quiz[${i}]`));
    const types = new Set(m.quiz.map((q) => q.type));
    if (types.size < 3) warn(where, `module quiz should mix question types (single, multi, order, match, short); found ${[...types].join(', ')}`);
  }
  if (!m.cheatsheet || (!m.cheatsheet.blocks && !m.cheatsheet.ref)) err(where, 'needs cheatsheet { title, blocks } or { ref: "<reference cheat sheet id>" }');
  else if (m.cheatsheet.ref) {
    const cs = C.cheatsheets.find((c) => c.id === m.cheatsheet.ref);
    if (!cs) (FINAL ? err : warn)(where, `cheatsheet ref "${m.cheatsheet.ref}" is not registered with COURSE.addCheatsheet`);
  } else { needStr(m.cheatsheet, 'title', where); checkBlocks(m.cheatsheet.blocks, `${m.id}.cheatsheet`); }
  if (!Array.isArray(m.references) || m.references.length < 2 || m.references.length > 5) err(where, 'needs 2–5 module references');
  else m.references.forEach((r, i) => { if (!isStr(r.title) || !isUrl(r.url)) err(`${m.id}.references[${i}]`, 'reference needs title and https url'); });
  // sessions per module
  const sessions = PlanCore.buildSessions({ modules: [m] });
  if (sessions.length !== exp.sessions) err(where, `module makes ${sessions.length} sessions, the syllabus says ${exp.sessions}`);
  sessions.forEach((s) => {
    if (s.unpaired) err(where, `30-minute lesson ${s.items[0]} has no 30-minute partner`);
    if (s.minutes !== 60) err(where, `session ${s.title} totals ${s.minutes} minutes, expected 60`);
  });
}

// ---------------------------------------------------------------- other collections
function checkInterview() {
  const where = 'interview';
  const counts = {};
  const must = new Map();
  C.interview.forEach((q, i) => {
    const w = `interview[${i}] (${q.id || '?'})`;
    claimId(q.id, w);
    ['q', 'answer', 'why', 'module'].forEach((k) => needStr(q, k, w));
    if (!IV_CATS[q.cat]) err(w, `cat must be one of ${Object.keys(IV_CATS).join(', ')}`);
    if (!['concept', 'scenario', 'troubleshooting', 'design', 'behavioural'].includes(q.type)) err(w, 'type must be concept|scenario|troubleshooting|design|behavioural');
    if (![1, 2, 3].includes(q.difficulty)) err(w, 'difficulty must be 1, 2 or 3');
    if (!['very common', 'common', 'occasional'].includes(q.freq)) err(w, 'freq must be very common|common|occasional');
    if (!Array.isArray(q.followups) || q.followups.length < 1) err(w, 'needs at least 1 follow-up {q, a}');
    else q.followups.forEach((f, j) => { if (!isStr(f.q) || !isStr(f.a)) err(`${w}.followups[${j}]`, 'follow-up needs q and a'); });
    if (isStr(q.module) && C.modules.length && !C.modules.some((m) => m.id === q.module)) (FINAL ? err : warn)(w, `module "${q.module}" does not exist`);
    checkText(q, w);
    counts[q.cat] = (counts[q.cat] || 0) + 1;
    if (q.must) { if (must.has(q.must)) err(w, `must-include #${q.must} appears twice`); must.set(q.must, q.id); }
  });
  if (FINAL || C.interview.length) {
    for (const [cat, n] of Object.entries(IV_CATS)) if ((counts[cat] || 0) < n) (FINAL ? err : warn)(where, `category ${cat} needs ${n} questions, found ${counts[cat] || 0}`);
    if (C.interview.length < 175) (FINAL ? err : warn)(where, `needs at least 175 questions, found ${C.interview.length}`);
    for (let k = 1; k <= 36; k += 1) if (!must.has(k)) (FINAL ? err : warn)(where, `must-include question #${k} is missing`);
  }
  C.drills.forEach((d, i) => { const w = `drills[${i}]`; claimId(d.id, w); ['title', 'scenario', 'walkthrough'].forEach((k) => needStr(d, k, w)); if (!(d.minutes >= 10 && d.minutes <= 15)) err(w, 'drill minutes must be 10–15'); needArr(d, 'checklist', w); checkText(d, w); });
  C.designs.forEach((d, i) => { const w = `designs[${i}]`; claimId(d.id, w); ['title', 'brief'].forEach((k) => needStr(d, k, w)); if (d.minutes !== 45) err(w, 'design exercise minutes must be 45'); needArr(d, 'requirements', w); if (!d.model) err(w, 'needs model'); else checkBlocks(d.model, `${w}.model`); if (!d.cost) err(w, 'needs cost estimate'); else checkBlocks(d.cost, `${w}.cost`); checkText(d, w, ['model', 'cost']); });
  C.mocks.forEach((d, i) => { const w = `mocks[${i}]`; claimId(d.id, w); needStr(d, 'title', w); if (!(d.minutes > 0)) err(w, 'needs minutes'); needArr(d, 'sections', w); needArr(d, 'rubric', w); checkText(d, w); });
  C.behavioural.forEach((d, i) => { const w = `behavioural[${i}]`; claimId(d.id, w); ['prompt', 'project', 'guide'].forEach((k) => needStr(d, k, w)); checkText(d, w); });
  if (FINAL || C.drills.length) {
    if (C.drills.length < 10) (FINAL ? err : warn)(where, `needs 10 scenario drills, found ${C.drills.length}`);
    if (C.designs.length < 5) (FINAL ? err : warn)(where, `needs 5 design exercises, found ${C.designs.length}`);
    if (C.mocks.length < 3) (FINAL ? err : warn)(where, `needs 3 mock-interview formats, found ${C.mocks.length}`);
    if (C.behavioural.length < 6) (FINAL ? err : warn)(where, `needs at least 6 behavioural prompts, found ${C.behavioural.length}`);
  }
}

function checkSaa() {
  const where = 'saa';
  const sets = { exam1: [], exam2: [], drill: [] };
  C.saa.forEach((q, i) => {
    const w = `saa[${i}] (${q.id || '?'})`;
    claimId(q.id, w);
    if (!sets[q.set]) { err(w, 'set must be exam1, exam2 or drill'); return; }
    sets[q.set].push(q);
    if (![1, 2, 3, 4].includes(q.domain)) err(w, 'domain must be 1–4');
    if (!SAA_TASKS.includes(q.task) || String(q.task)[0] !== String(q.domain)) err(w, `task must be a task statement of domain ${q.domain}`);
    needStr(q, 'stem', w); needStr(q, 'explain', w);
    if (q.type === 'single') { checkOptions(q.options, w, { multi: false }); if ((q.options || []).length !== 4) err(w, 'single-response SAA questions have 4 options'); }
    else if (q.type === 'multi') {
      checkOptions(q.options, w, { multi: true });
      const nc = (q.options || []).filter((o) => o.correct).length;
      if (q.pick !== nc) err(w, `pick (${q.pick}) must equal the number of correct options (${nc})`);
      if ((q.options || []).length < 5) err(w, 'multiple-response SAA questions have at least 5 options');
    } else err(w, 'type must be single or multi');
    if (!Array.isArray(q.keywords) || q.keywords.length < 1) err(w, 'needs requirement keywords');
    else q.keywords.forEach((k) => { if (!(q.stem || '').toLowerCase().includes(String(k).toLowerCase())) err(w, `keyword "${k}" does not appear in the stem`); });
    if (q.lessons !== undefined && !Array.isArray(q.lessons)) err(w, 'lessons must be an array of lesson ids');
    else (q.lessons || []).forEach((id) => { if (lessonIdsAll.size && !lessonIdsAll.has(id)) (FINAL ? err : warn)(w, `unknown lesson "${id}" in lessons`); });
    checkText(q, w, ['options']);
  });
  const weights = { 1: 0.30, 2: 0.26, 3: 0.24, 4: 0.20 };
  for (const s of ['exam1', 'exam2']) {
    const list = sets[s];
    if (!list.length && !FINAL) continue;
    if (list.length !== 65) err(where, `${s} needs exactly 65 questions, found ${list.length}`);
    for (const d of [1, 2, 3, 4]) {
      const n = list.filter((q) => q.domain === d).length;
      const target = 65 * weights[d];
      if (Math.abs(n - target) > 2) err(where, `${s} domain ${d} has ${n} questions; target ${target.toFixed(1)} ± 2`);
    }
    const multi = list.filter((q) => q.type === 'multi').length;
    if (list.length && (multi < 6 || multi > 20)) warn(where, `${s} has ${multi} multiple-response questions; real exams have a minority (about 10–15)`);
  }
  if (sets.drill.length || FINAL) for (const d of [1, 2, 3, 4]) {
    const n = sets.drill.filter((q) => q.domain === d).length;
    if (n < 10) (FINAL ? err : warn)(where, `drills for domain ${d} need 10 questions, found ${n}`);
  }
  if (C.saaTasks.length || FINAL) {
    const t = new Set(C.saaTasks.map((x) => x.id));
    SAA_TASKS.forEach((id) => { if (!t.has(id)) (FINAL ? err : warn)(where, `saaTasks is missing task statement ${id}`); });
    C.saaTasks.forEach((x, i) => { needStr(x, 'title', `saaTasks[${i}]`); checkText(x, `saaTasks[${i}]`); });
  }
  const stems = new Map();
  C.saa.forEach((q) => { const k = (q.stem || '').slice(0, 120).toLowerCase(); if (stems.has(k)) warn(where, `possible duplicate SAA stems: ${q.id} and ${stems.get(k)}`); stems.set(k, q.id); });
}

function checkReference() {
  const terms = new Set();
  C.glossary.forEach((g, i) => {
    const w = `glossary[${i}]`;
    if (!isStr(g.term) || !isStr(g.def)) err(w, 'glossary entry needs term and def');
    const k = (g.term || '').toLowerCase();
    if (terms.has(k)) err(w, `duplicate glossary term ${g.term}`);
    terms.add(k);
    checkText(g, w);
  });
  if ((FINAL || C.glossary.length) && C.glossary.length < 120) (FINAL ? err : warn)('glossary', `needs at least 120 terms, found ${C.glossary.length}`);
  C.serviceMap.forEach((r, i) => {
    const w = `serviceMap[${i}]`;
    ['cat', 'aws', 'azure', 'gcp', 'notes', 'checked'].forEach((k) => needStr(r, k, w));
    if (!Array.isArray(r.src) || !r.src.every(isUrl)) err(w, 'src must be a list of https URLs to official comparison pages');
    checkText(r, w);
  });
  if ((FINAL || C.serviceMap.length) && C.serviceMap.length < 60) (FINAL ? err : warn)('serviceMap', `needs at least 60 rows, found ${C.serviceMap.length}`);
  const cs = new Set(C.cheatsheets.map((c) => c.id));
  C.cheatsheets.forEach((c, i) => { const w = `cheatsheets[${i}] (${c.id})`; claimId(`cheatsheet-${c.id}`, w); needStr(c, 'title', w); if (!c.blocks) err(w, 'needs blocks'); else checkBlocks(c.blocks, w); checkText(c, w, ['blocks']); });
  if (FINAL || C.cheatsheets.length) CHEATSHEETS.forEach((id) => { if (!cs.has(id)) (FINAL ? err : warn)('cheatsheets', `missing cheat sheet "${id}"`); });
  C.commands.forEach((c, i) => { const w = `commands[${i}]`; ['cmd', 'what', 'group'].forEach((k) => needStr(c, k, w)); checkText(c, w); });
  if ((FINAL || C.commands.length) && C.commands.length < 40) (FINAL ? err : warn)('commands', `needs at least 40 CLI quick-reference entries, found ${C.commands.length}`);
}

function checkProjects() {
  ['p1', 'p2', 'p3'].forEach((pid) => { if ((FINAL || C.projects.length) && !C.projects.find((p) => p.id === pid)) (FINAL ? err : warn)('projects', `missing project ${pid}`); });
  C.projects.forEach((p, i) => {
    const w = `projects[${i}] (${p.id})`;
    claimId(`project-${p.id}`, w);
    ['title', 'problem', 'readme'].forEach((k) => needStr(p, k, w));
    ['features', 'stack', 'milestones', 'acceptance', 'stretch', 'publish', 'bullets', 'rubric'].forEach((k) => needArr(p, k, w));
    checkText(p, w);
  });
  C.adrs.forEach((a, i) => { const w = `adrs[${i}]`; claimId(a.id, w); ['title', 'status', 'context', 'decision', 'consequences'].forEach((k) => needStr(a, k, w)); checkText(a, w); });
  if ((FINAL || C.adrs.length) && C.adrs.length < 5) (FINAL ? err : warn)('adrs', `needs at least 5 KiranaLoop ADRs, found ${C.adrs.length}`);
}

function checkPages() {
  C.pages.forEach((p, i) => { const w = `pages[${i}] (${p.id})`; claimId(`page-${p.id}`, w); needStr(p, 'title', w); if (!p.blocks) err(w, 'needs blocks'); else checkBlocks(p.blocks, w); checkText(p, w, ['blocks']); });
  if (FINAL || C.pages.length) REQUIRED_PAGES.forEach((id) => { if (!C.pages.find((p) => p.id === id)) (FINAL ? err : warn)('pages', `missing page "${id}"`); });
}

function checkFacts() {
  const where = 'facts';
  for (const [id, p] of Object.entries(C.facts.prices)) {
    const w = `facts.prices["${id}"]`;
    if (typeof p.usd !== 'number') err(w, 'usd must be a number');
    ['label', 'unit', 'region', 'checked', 'url'].forEach((k) => needStr(p, k, w));
    if (p.url && !/^https:\/\/(aws\.amazon\.com|docs\.aws\.amazon\.com|calculator\.aws)\//.test(p.url)) err(w, 'url must be an official AWS pricing or documentation page');
    if (p.checked && !/^\d{4}-\d{2}-\d{2}$/.test(p.checked)) err(w, 'checked must be YYYY-MM-DD');
  }
  C.facts.sources.forEach((s, i) => { const w = `facts.sources[${i}]`; needStr(s, 'title', w); if (!isUrl(s.url)) err(w, 'source needs https url'); needStr(s, 'checked', w); needStr(s, 'used', w); });
  if (FINAL && Object.keys(C.facts.prices).length < 30) err(where, 'expected the verified price table (at least 30 prices)');
}

// Visits every string, including strings that sit directly in arrays (blocks, table rows, lists), with the
// path to it and the nearest object key above it.
function walkStrings(value, fn, trail = [], key = null) {
  if (typeof value === 'string') { fn(value, trail, key); return; }
  if (Array.isArray(value)) { value.forEach((v, i) => walkStrings(v, fn, trail.concat(i), key)); return; }
  if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walkStrings(v, fn, trail.concat(k), k);
}

function checkPlaceholders() {
  const BAD = /\b(TODO|TBD|FIXME)\b|lorem ipsum|\bcoming soon\b|\bXXX\b|\bplaceholder text\b|\[insert/i;
  walkStrings(C, (v, trail, k) => {
    if (trail[0] === 'outputs' || trail[0] === 'labFiles') return;
    if (k === 'url' || k === 'src') return;
    const s = v.replace(/Coming Soon to AWS Certification/gi, '').replace(/https?:\/\/\S+/g, '');
    if (BAD.test(s)) err(trail.join('.'), `placeholder text: "${(s.match(BAD) || [''])[0]}"`);
  });
}

function checkSpelling() {
  // British/Indian English in prose. Proper names (AWS Organizations, Cost Optimization Hub, Compute Optimizer, exam domain titles) are allowed.
  const AMERICAN = /\b(optimiz(e|es|ed|ing|ation|ations)|behavior(s|al)?|analyz(e|es|ed|ing)|favorite|labeled|labeling|modeling|modeled|catalog(?!ue)|initializ(e|ed|es|ing)|centralized|prioritiz(e|ed|es|ing)|summariz(e|ed|es|ing)|utiliz(e|ed|es|ing|ation)|minimiz(e|ed|es|ing)|maximiz(e|ed|es|ing)|categoriz(e|ed)|customiz(e|ed|able)|authoriz(e|ed|ation|er|ers)|organiz(e|ed|ing)|recogniz(e|ed)|standardiz(e|ed)|serializ(e|ed|ation)|license(d)? to|defense|offense|practicing|practiced)\b/i;
  const ALLOW = /(Service Authorization Reference|encoded authorization message|DecodeAuthorizationMessage|decode-authorization-message|price-capacity-optimized|capacity-optimized|lowest-price|Authorization:|Authorization header|Retry behavior|AWS Organizations|Cost Optimization Hub|Compute Optimizer|Cost-Optimized|Optimized for|Lambda authorizer|JWT authorizer|authorizer(s)?\b|Authorization header|OAuth|authorization code|Design Cost-Optimized|I\/O-Optimized|Throughput Optimized HDD|Cold HDD|Knowledge Catalog|optimized-|catalog-service|catalogue)/i;
  walkStrings(C, (v, trail, k) => {
    if (['outputs', 'labFiles', 'facts'].includes(trail[0])) return;
    // Code, commands, ids and run specs (setup scripts, normalize patterns) are not prose.
    if (['code', 'url', 'src', 'id', 'cmd', 'accept', 'setup', 'normalize', 'model'].includes(k) && typeof k === 'string' && (k !== 'model' || /^\s*(aws|cdk|curl|mvn|java|npm|jq)\b/.test(v))) return;
    if (trail.includes('run')) return;
    const prose = v.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '').replace(/https?:\/\/\S+/g, '');
    const m = AMERICAN.exec(prose.replace(new RegExp(ALLOW.source, 'gi'), ''));
    if (m) warn(trail.join('.'), `American spelling "${m[0]}" (use British/Indian English, e.g. optimise, behaviour, analyse)`);
  });
}

function checkPlan() {
  const sessions = PlanCore.buildSessions(C);
  const kinds = sessions.reduce((a, s) => { a[s.kind] = (a[s.kind] || 0) + 1; return a; }, {});
  const lessons = C.modules.reduce((n, m) => n + (m.lessons || []).length, 0);
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  if (FINAL) {
    if (C.modules.length !== 13) err('plan', `expected 13 modules, found ${C.modules.length}`);
    if (sessions.length !== 90) err('plan', `expected 90 sessions, found ${sessions.length}`);
    if (lessons !== 76) err('plan', `expected 76 lessons, found ${lessons}`);
    if (kinds.lesson !== 67) err('plan', `expected 67 lesson sessions, found ${kinds.lesson}`);
    if (kinds.lab !== 13 || kinds.review !== 5 || kinds.checkpoint !== 5) err('plan', `expected 13 labs, 5 reviews, 5 checkpoints; found ${kinds.lab}, ${kinds.review}, ${kinds.checkpoint}`);
    const minutes = sessions.reduce((n, s) => n + s.minutes, 0);
    if (minutes !== 5400) err('plan', `sessions total ${minutes} minutes, expected 5400 (90 × 60)`);
    for (const ph of C.phases) {
      const n = sessions.filter((s) => s.phase === ph.num).length;
      if (n !== ph.sessions) err('plan', `phase ${ph.num} has ${n} sessions, expected ${ph.sessions}`);
    }
  }
  return { sessions: sessions.length, kinds, lessons, total: sum(kinds) };
}

// ---------------------------------------------------------------- run
const order = C.modules.map((m) => m.id);
const seen = new Set();
C.modules.forEach((m) => { if (seen.has(m.id)) err('modules', `module ${m.id} registered twice`); seen.add(m.id); });
if (order.join(',') !== [...order].sort().join(',')) err('modules', 'modules must load in order m01…m13 (file names sort the load order)');

const doAll = !onlyModule && !onlyPart;
for (const m of C.modules) if (doAll || onlyModule === m.id) checkModule(m);
if (onlyModule && !C.modules.find((m) => m.id === onlyModule)) err('modules', `module ${onlyModule} not found`);
if (doAll || onlyPart === 'interview') checkInterview();
if (doAll || onlyPart === 'saa') checkSaa();
if (doAll || onlyPart === 'reference') checkReference();
if (doAll || onlyPart === 'projects') checkProjects();
if (doAll || onlyPart === 'pages') checkPages();
checkFacts();
checkPlaceholders();
checkSpelling();
const plan = checkPlan();

// Only report problems that belong to the requested scope (shared checks always run).
function inScope(line) {
  if (doAll) return true;
  if (onlyModule) return line.startsWith(`${onlyModule}.`) || line.startsWith(`module ${onlyModule}`) || line.includes(`modules.${C.modules.findIndex((m) => m.id === onlyModule)}.`) || line.startsWith('facts') || line.startsWith('modules');
  if (line.startsWith('load (')) return true;
  if (onlyPart === 'interview') return /^(interview|drills|designs|mocks|behavioural)/.test(line);
  if (onlyPart === 'saa') return /^saa/.test(line);
  if (onlyPart === 'reference') return /^(glossary|serviceMap|cheatsheets|commands)/.test(line);
  if (onlyPart === 'projects') return /^(projects|adrs)/.test(line);
  if (onlyPart === 'pages') return /^pages/.test(line);
  if (onlyPart === 'facts') return /^facts/.test(line);
  return true;
}
const E = errors.filter(inScope);
const W = warnings.filter(inScope);

const lessonCount = C.modules.reduce((n, m) => n + (m.lessons || []).length, 0);
const summary = `modules ${C.modules.length}/13 · lessons ${lessonCount}/76 · sessions ${plan.sessions}/90 · interview ${C.interview.length} · SAA ${C.saa.length} · glossary ${C.glossary.length} · service map ${C.serviceMap.length} · prices ${Object.keys(C.facts.prices).length} · outputs ${Object.keys(C.outputs).length}`;
if (!QUIET) {
  W.slice(0, 400).forEach((w) => console.log(`warn  ${w}`));
  if (W.length > 400) console.log(`… ${W.length - 400} more warnings`);
}
E.slice(0, 400).forEach((e) => console.log(`ERROR ${e}`));
if (E.length > 400) console.log(`… ${E.length - 400} more errors`);
console.log(`\n${summary}`);
console.log(`${E.length} error(s), ${W.length} warning(s)${FINAL ? ' [final]' : ''}${onlyModule ? ` [module ${onlyModule}]` : ''}${onlyPart ? ` [part ${onlyPart}]` : ''}`);
process.exit(E.length ? 1 : 0);
