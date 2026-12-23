// Content validation. Every check here mirrors a rule in the course prompt
// (Part A13 and Part B4, B5, B8, B9). Errors fail the build; warnings print.
import fs from 'node:fs';
import path from 'node:path';
import { md, plain, words } from './md.mjs';

export const SYLLABUS = {
  // module id -> [lesson count, lab count, closing type, phase]
  m01: [9, 2, 'checkpoint', 1],
  m02: [4, 1, 'review', 2],
  m03: [5, 1, 'review', 2],
  m04: [7, 1, 'checkpoint', 2],
  m05: [4, 1, 'review', 3],
  m06: [6, 1, 'review', 3],
  m07: [4, 1, 'review', 3],
  m08: [7, 1, 'checkpoint', 3],
  m09: [5, 1, 'review', 4],
  m10: [4, 1, 'review', 4],
  m11: [7, 1, 'checkpoint', 4],
  m12: [6, 2, 'review', 5],
  m13: [4, 1, 'checkpoint', 5],
};
export const LABELS = ['Core', 'High priority', 'Good to know'];
export const WIDGETS = [
  'bean-lifecycle',
  'autoconfig-explorer',
  'request-tracer',
  'tx-propagation',
  'n-plus-one',
  'isolation-lab',
  'resilience-playground',
  'outbox-saga',
  'jwt-tester',
  'jvm-memory',
  'sql-runner',
];
export const IQ_CATEGORIES = {
  java: ['Core Java, collections and the language', 35],
  concurrency: ['Concurrency, virtual threads and the JVM', 20],
  spring: ['Spring core and Boot internals', 25],
  rest: ['REST and API design', 15],
  data: ['SQL, JPA, transactions and caching', 25],
  security: ['Security', 12],
  testing: ['Testing', 8],
  micro: ['Microservices, messaging and resilience', 20],
  scenarios: ['Production scenarios', 15],
  behavioural: ['Behavioural and project stories', 10],
};
const PLACEHOLDER = /\b(TODO|TBD|FIXME|lorem ipsum|coming soon|placeholder text|XXX)\b/i;
// Legacy APIs may appear in code only inside "Legacy, for migration" boxes (A13).
const LEGACY_CODE = [
  /\bRestTemplate\b/,
  /\bTestRestTemplate\b/,
  /@MockBean\b/,
  /@SpyBean\b/,
  /\bWebSecurityConfigurerAdapter\b/,
  /\.and\(\)/,
  /spring-boot-starter-web(?![a-z-])/,
];
const PREVIEW_MARKERS = /StructuredTaskScope|LazyConstant|StableValue|primitive types? in patterns|primitive patterns/;

export class Report {
  constructor() {
    this.errors = [];
    this.warnings = [];
  }
  err(where, msg) {
    this.errors.push(`${where}: ${msg}`);
  }
  warn(where, msg) {
    this.warnings.push(`${where}: ${msg}`);
  }
}

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const sentences = (s) => (plain(s).match(/[^.!?]+[.!?]+(\s|$)/g) || []).length;

function checkMd(rep, where, value, { min = 1, max = Infinity, required = true } = {}) {
  if (!isStr(value)) {
    if (required) rep.err(where, 'missing or empty');
    return;
  }
  try {
    const ctx = {};
    md(value, ctx);
    for (const u of ctx.links || []) {
      if (!/^(https:\/\/|#\/)/.test(u)) rep.err(where, `link must be https:// or an in-app #/ route: ${u}`);
    }
    checkCodeBlocks(rep, where, ctx.codeBlocks || []);
  } catch (e) {
    rep.err(where, `markdown error: ${e.message}`);
  }
  const w = words(value);
  if (w < min) rep.err(where, `too short (${w} words, need at least ${min})`);
  if (w > max) rep.warn(where, `long (${w} words, aim for at most ${max})`);
  if (PLACEHOLDER.test(value)) rep.err(where, `placeholder text: ${value.match(PLACEHOLDER)[0]}`);
}

export function checkCodeBlocks(rep, where, blocks) {
  for (const b of blocks) {
    if (b.inLegacy) continue;
    for (const re of LEGACY_CODE) {
      if (re.test(b.code)) rep.err(where, `legacy API ${re} in code outside a "> [!LEGACY]" box`);
    }
  }
}

function checkRefs(rep, where, refs, min, max) {
  if (!Array.isArray(refs) || refs.length < min || refs.length > max) {
    rep.err(where, `needs ${min}-${max} references, has ${Array.isArray(refs) ? refs.length : 0}`);
    return;
  }
  refs.forEach((r, i) => {
    if (!isStr(r.title)) rep.err(`${where}[${i}]`, 'reference title missing');
    if (!/^https:\/\//.test(r.url || '')) rep.err(`${where}[${i}]`, `reference url must be https: ${r.url}`);
  });
}

export function checkQuestion(rep, where, q, ids, { allowTry = false } = {}) {
  if (!isStr(q.id)) rep.err(where, 'question id missing');
  else if (ids) {
    if (ids.has(q.id)) rep.err(where, `duplicate id ${q.id}`);
    ids.add(q.id);
  }
  const types = allowTry
    ? ['single', 'multi', 'order', 'match', 'short', 'predict', 'fill', 'fixbug', 'command', 'design', 'self']
    : ['single', 'multi', 'order', 'match', 'short', 'predict'];
  if (!types.includes(q.type)) {
    rep.err(where, `type must be one of ${types.join(', ')} (got ${q.type})`);
    return;
  }
  checkMd(rep, `${where}.prompt`, q.prompt, { min: 3 });
  if (q.code != null && !isStr(q.code)) rep.err(where, 'code must be a string');
  if (q.code) checkCodeBlocks(rep, `${where}.code`, [{ code: q.code }]);
  const needsWhy = (o, w) => {
    if (!isStr(o.text)) rep.err(w, 'option text missing');
    if (!isStr(o.why)) rep.err(w, 'option needs a "why" explanation (right or wrong)');
    if (typeof o.correct !== 'boolean') rep.err(w, 'option needs correct: true|false');
  };
  switch (q.type) {
    case 'single':
    case 'predict':
    case 'design':
      if (q.type === 'design' && q.checklist) {
        checkSelf(rep, where, q);
        break;
      }
      if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 6) rep.err(where, 'needs 3-6 options');
      else {
        q.options.forEach((o, i) => needsWhy(o, `${where}.options[${i}]`));
        const c = q.options.filter((o) => o.correct).length;
        if (c !== 1) rep.err(where, `single-answer question needs exactly 1 correct option (has ${c})`);
      }
      break;
    case 'multi':
      if (!Array.isArray(q.options) || q.options.length < 3 || q.options.length > 7) rep.err(where, 'needs 3-7 options');
      else {
        q.options.forEach((o, i) => needsWhy(o, `${where}.options[${i}]`));
        const c = q.options.filter((o) => o.correct).length;
        if (c < 2) rep.err(where, `multi-answer question needs at least 2 correct options (has ${c})`);
      }
      break;
    case 'order':
      if (!Array.isArray(q.items) || q.items.length < 3 || q.items.length > 8) rep.err(where, 'order needs 3-8 items (in the correct order)');
      else q.items.forEach((it, i) => !isStr(it) && rep.err(`${where}.items[${i}]`, 'empty item'));
      if (new Set(q.items || []).size !== (q.items || []).length) rep.err(where, 'order items must be distinct');
      checkMd(rep, `${where}.why`, q.why, { min: 8 });
      break;
    case 'match':
      if (!Array.isArray(q.pairs) || q.pairs.length < 3 || q.pairs.length > 7) rep.err(where, 'match needs 3-7 pairs');
      else q.pairs.forEach((p, i) => (!isStr(p.left) || !isStr(p.right)) && rep.err(`${where}.pairs[${i}]`, 'pair needs left and right'));
      checkMd(rep, `${where}.why`, q.why, { min: 8 });
      break;
    case 'short':
    case 'command':
      if (!Array.isArray(q.accept) || q.accept.length < 1) rep.err(where, 'needs accept: [strings or "/regex/i"]');
      else
        q.accept.forEach((a) => {
          if (typeof a !== 'string' || !a.length) rep.err(where, 'accept entries must be non-empty strings');
          else if (a.startsWith('/')) {
            const m = /^\/(.*)\/([a-z]*)$/.exec(a);
            try {
              if (!m) throw new Error('bad');
              new RegExp(m[1], m[2]);
            } catch {
              rep.err(where, `invalid regex in accept: ${a}`);
            }
          }
        });
      if (!isStr(q.answer)) rep.err(where, 'needs a model answer');
      checkMd(rep, `${where}.why`, q.why, { min: 8 });
      break;
    case 'fill':
      if (!isStr(q.code) || !q.code.includes('___')) rep.err(where, 'fill needs code with ___ blanks');
      else {
        const n = q.code.split('___').length - 1;
        if (!Array.isArray(q.blanks) || q.blanks.length !== n) rep.err(where, `fill has ${n} blanks but blanks[] has ${q.blanks?.length}`);
        else q.blanks.forEach((b, i) => (!Array.isArray(b) || !b.length) && rep.err(`${where}.blanks[${i}]`, 'needs accepted answers'));
      }
      checkMd(rep, `${where}.why`, q.why, { min: 8 });
      break;
    case 'fixbug':
      if (!isStr(q.code)) rep.err(where, 'fixbug needs code');
      if (!Array.isArray(q.bugLines) || !q.bugLines.length) rep.err(where, 'fixbug needs bugLines: [1-based line numbers]');
      else {
        const n = (q.code || '').split('\n').length;
        q.bugLines.forEach((l) => (l < 1 || l > n) && rep.err(where, `bug line ${l} outside 1..${n}`));
      }
      checkMd(rep, `${where}.fix`, q.fix, { min: 5 });
      checkMd(rep, `${where}.why`, q.why, { min: 8 });
      break;
    case 'self':
      checkSelf(rep, where, q);
      break;
  }
}

function checkSelf(rep, where, q) {
  if (!Array.isArray(q.checklist) || q.checklist.length < 2) rep.err(where, 'self-check task needs a checklist (2+ items)');
  checkMd(rep, `${where}.model`, q.model, { min: 15 });
}

export function checkLesson(rep, mod, l, ctx) {
  const where = `${mod.id}/${l.id || '?'}`;
  if (!/^l\d{1,2}-\d{1,2}$/.test(l.id || '')) rep.err(where, `lesson id must look like l6-3 (got ${l.id})`);
  if (ctx.ids.has(l.id)) rep.err(where, `duplicate id ${l.id}`);
  ctx.ids.add(l.id);
  if (!/^\d{1,2}\.\d{1,2}$/.test(l.num || '')) rep.err(where, 'num must look like 6.3');
  if (l.id && l.num && l.id !== 'l' + l.num.replace('.', '-')) rep.err(where, `id ${l.id} does not match num ${l.num}`);
  if (!isStr(l.title)) rep.err(where, 'title missing');
  if (!(l.minutes >= 45 && l.minutes <= 60)) rep.err(where, `minutes must be 45-60 (got ${l.minutes})`);
  if (!LABELS.includes(l.label)) rep.err(where, `label must be one of ${LABELS.join(', ')}`);
  if (!Array.isArray(l.prereqs)) rep.err(where, 'prereqs must be an array (may be empty)');
  // 2. In simple words: 2-4 sentences
  checkMd(rep, `${where}.simple`, l.simple, { min: 20, max: 110 });
  const sc = sentences(l.simple || '');
  if (sc < 2 || sc > 4) rep.err(`${where}.simple`, `needs 2-4 sentences (found ${sc})`);
  // 3. Analogy
  if (!l.analogy) rep.err(where, 'analogy missing');
  else {
    checkMd(rep, `${where}.analogy.text`, l.analogy.text, { min: 25, max: 160 });
    checkMd(rep, `${where}.analogy.limit`, l.analogy.limit, { min: 8, max: 70 });
  }
  // 4. How it works
  checkMd(rep, `${where}.how`, l.how, { min: 300, max: 1500 });
  const dctx = {};
  try {
    md(l.how || '', dctx);
  } catch {}
  const diagramIds = new Set((l.diagrams || []).map((d) => d.id));
  for (const slot of dctx.diagrams || []) if (!diagramIds.has(slot)) rep.err(`${where}.how`, `{{diagram:${slot}}} has no matching diagram`);
  for (const d of l.diagrams || []) {
    if (ctx.diagramIds.has(d.id)) rep.err(where, `duplicate diagram id ${d.id}`);
    ctx.diagramIds.add(d.id);
    if (!isStr(d.title) || !isStr(d.desc)) rep.err(`${where}.diagram ${d.id}`, 'needs title and desc (text description)');
  }
  if (!(l.diagrams || []).length && !l.widget) rep.warn(where, 'no diagram or simulator; add one wherever a picture helps');
  // 5. Worked example
  if (!l.example || !Array.isArray(l.example.tabs) || !l.example.tabs.length) rep.err(where, 'example.tabs missing');
  else {
    if (l.example.intro) checkMd(rep, `${where}.example.intro`, l.example.intro, { min: 5 });
    l.example.tabs.forEach((t, i) => {
      const w = `${where}.example.tabs[${i}]`;
      if (!isStr(t.label)) rep.err(w, 'tab label missing');
      if (t.example) {
        ctx.examples.push({ where: w, id: t.example, legacy: !!t.legacy });
      } else if (t.illustrative === true) {
        if (!t.code || !isStr(t.code.code)) rep.err(w, 'illustrative tab needs code: {lang, code}');
        else if (!t.legacy) checkCodeBlocks(rep, w, [{ code: t.code.code }]);
        if (!isStr(t.why)) rep.err(w, 'illustrative tab needs "why" (why it was not run)');
      } else rep.err(w, 'tab needs example: "<examples id>" (run) or illustrative: true with code');
    });
    if (l.example.after) checkMd(rep, `${where}.example.after`, l.example.after, { min: 5 });
  }
  // 6. Try it
  if (!Array.isArray(l.tryIt) || !l.tryIt.length) rep.err(where, 'tryIt needs at least one task');
  else l.tryIt.forEach((t, i) => checkQuestion(rep, `${where}.tryIt[${i}]`, t, ctx.qids, { allowTry: true }));
  if (l.widget && !WIDGETS.includes(l.widget)) rep.err(where, `unknown widget ${l.widget}`);
  // 7. Common mistakes
  if (!Array.isArray(l.mistakes) || l.mistakes.length < 3) rep.err(where, 'needs at least 3 common mistakes');
  else
    l.mistakes.forEach((m, i) => {
      checkMd(rep, `${where}.mistakes[${i}].mistake`, m.mistake, { min: 4 });
      checkMd(rep, `${where}.mistakes[${i}].fix`, m.fix, { min: 4 });
    });
  // 8. In production
  checkMd(rep, `${where}.production`, l.production, { min: 70 });
  // 9. Go deeper
  checkMd(rep, `${where}.deeper`, l.deeper, { min: 50 });
  // 10. Interview
  if (!l.interview) rep.err(where, 'interview missing');
  else {
    checkMd(rep, `${where}.interview.answer`, l.interview.answer, { min: 65, max: 150 });
    if (!Array.isArray(l.interview.followUps) || l.interview.followUps.length !== 2) rep.err(where, 'interview needs exactly 2 followUps');
    else
      l.interview.followUps.forEach((f, i) => {
        if (!isStr(f.q)) rep.err(`${where}.interview.followUps[${i}]`, 'q missing');
        checkMd(rep, `${where}.interview.followUps[${i}].a`, f.a, { min: 12 });
      });
  }
  // 11. Quick recall: line + 2-4 cards + 3 quick questions
  if (!l.recall || !isStr(l.recall.line)) rep.err(where, 'recall.line missing');
  else {
    if (!Array.isArray(l.recall.cards) || l.recall.cards.length < 2 || l.recall.cards.length > 4) rep.err(where, 'recall.cards needs 2-4 flashcards');
    else
      l.recall.cards.forEach((c, i) => {
        if (!isStr(c.front) || !isStr(c.back)) rep.err(`${where}.recall.cards[${i}]`, 'flashcard needs front and back');
        if (PLACEHOLDER.test(c.front + ' ' + c.back)) rep.err(`${where}.recall.cards[${i}]`, 'placeholder text');
      });
  }
  if (!Array.isArray(l.quick) || l.quick.length !== 3) rep.err(where, 'quick needs exactly 3 questions');
  else l.quick.forEach((q, i) => checkQuestion(rep, `${where}.quick[${i}]`, q, ctx.qids));
  // 12. References
  checkRefs(rep, `${where}.refs`, l.refs, 1, 3);
  // Preview features (A13)
  const all = JSON.stringify(l);
  if (PREVIEW_MARKERS.test(all)) {
    if (!/Preview in JDK 27/.test(all)) rep.err(where, 'mentions a preview feature: label it "Preview in JDK 27"');
    if (!/--enable-preview/.test(all)) rep.err(where, 'mentions a preview feature: include the exact --enable-preview command');
  }
  if (PLACEHOLDER.test(all)) rep.err(where, `placeholder text somewhere in lesson: ${all.match(PLACEHOLDER)[0]}`);
}

export function checkModule(rep, mod, ctx) {
  const where = mod.id || '?module';
  const syl = SYLLABUS[mod.id];
  if (!syl) {
    rep.err(where, 'unknown module id');
    return;
  }
  if (mod.phase !== syl[3]) rep.err(where, `phase must be ${syl[3]}`);
  if (!isStr(mod.title)) rep.err(where, 'title missing');
  checkMd(rep, `${where}.intro`, mod.intro, { min: 40 });
  if (!Array.isArray(mod.objectives) || mod.objectives.length < 3) rep.err(where, 'needs 3+ objectives ("By the end of this module you can")');
  if (!Array.isArray(mod.lessons)) rep.err(where, 'lessons missing');
  else {
    if (mod.lessons.length !== syl[0]) rep.err(where, `syllabus has ${syl[0]} lessons, module has ${mod.lessons.length}`);
    mod.lessons.forEach((l) => checkLesson(rep, mod, l, ctx));
  }
  if (!Array.isArray(mod.quiz) || mod.quiz.length < 10 || mod.quiz.length > 15) rep.err(where, `module quiz needs 10-15 questions (has ${mod.quiz?.length || 0})`);
  else {
    mod.quiz.forEach((q, i) => checkQuestion(rep, `${where}.quiz[${i}]`, q, ctx.qids));
    const types = new Set(mod.quiz.map((q) => q.type));
    for (const t of ['single', 'multi', 'order', 'match', 'short']) if (!types.has(t)) rep.err(`${where}.quiz`, `module quiz must include at least one "${t}" question`);
  }
  checkMd(rep, `${where}.summary`, mod.summary, { min: 120, max: 600 });
  if (!Array.isArray(mod.cheatsheets) || !mod.cheatsheets.length) rep.err(where, 'needs at least one cheat sheet');
  else
    mod.cheatsheets.forEach((c, i) => {
      if (!isStr(c.id) || !isStr(c.title)) rep.err(`${where}.cheatsheets[${i}]`, 'needs id and title');
      if (ctx.ids.has(c.id)) rep.err(where, `duplicate id ${c.id}`);
      ctx.ids.add(c.id);
      if (!Array.isArray(c.sections) || !c.sections.length) rep.err(`${where}.cheatsheets[${i}]`, 'needs sections');
      else c.sections.forEach((s, k) => {
        if (!isStr(s.title)) rep.err(`${where}.cheatsheets[${i}].sections[${k}]`, 'section title missing');
        checkMd(rep, `${where}.cheatsheets[${i}].sections[${k}]`, s.md, { min: 10 });
      });
    });
  checkRefs(rep, `${where}.refs`, mod.refs, 2, 5);
  // closing session
  const c = mod.closing;
  if (!c) rep.err(where, 'closing session missing');
  else {
    if (c.type !== syl[2]) rep.err(`${where}.closing`, `must be a ${syl[2]}`);
    if (!isStr(c.id) || !isStr(c.title)) rep.err(`${where}.closing`, 'needs id and title');
    if (ctx.ids.has(c.id)) rep.err(where, `duplicate id ${c.id}`);
    ctx.ids.add(c.id);
    // Reviews are normal 60-minute sessions. Checkpoints may run longer: the M4
    // practical alone is 45 minutes and the final checkpoint holds a 60-minute mock.
    const maxMin = c.type === 'checkpoint' ? 90 : 60;
    if (!(c.minutes >= 45 && c.minutes <= maxMin)) rep.err(`${where}.closing`, `minutes must be 45-${maxMin}`);
    if (!Array.isArray(c.steps) || c.steps.length < 3) rep.err(`${where}.closing`, 'needs steps');
    else {
      const sum = c.steps.reduce((a, s) => a + (s.minutes || 0), 0);
      if (sum !== c.minutes) rep.err(`${where}.closing`, `step minutes add up to ${sum}, session says ${c.minutes}`);
      c.steps.forEach((s, i) => {
        if (!isStr(s.title) || !isStr(s.kind)) rep.err(`${where}.closing.steps[${i}]`, 'needs title and kind');
      });
    }
    if (!c.spoken || !isStr(c.spoken.q) || !Array.isArray(c.spoken.points) || c.spoken.points.length < 3) rep.err(`${where}.closing`, 'needs spoken: {q, points[3+], model}');
    else checkMd(rep, `${where}.closing.spoken.model`, c.spoken.model, { min: 80 });
  }
}

export function checkLab(rep, lab, ctx, root) {
  const where = lab.id || '?lab';
  if (!/^lab-m\d\d-[a-z0-9-]+$/.test(lab.id || '')) rep.err(where, 'lab id must look like lab-m05-inventory');
  if (ctx.ids.has(lab.id)) rep.err(where, `duplicate id ${lab.id}`);
  ctx.ids.add(lab.id);
  for (const f of ['title', 'dir', 'after']) if (!isStr(lab[f])) rep.err(where, `${f} missing`);
  if (!(lab.minutes >= 45 && lab.minutes <= 60)) rep.err(where, 'minutes must be 45-60');
  checkMd(rep, `${where}.goal`, lab.goal, { min: 20 });
  checkMd(rep, `${where}.setup`, lab.setup, { min: 20 });
  if (!Array.isArray(lab.steps) || lab.steps.length < 3) rep.err(where, 'needs 3+ numbered steps');
  else lab.steps.forEach((s, i) => {
    if (!isStr(s.title)) rep.err(`${where}.steps[${i}]`, 'title missing');
    checkMd(rep, `${where}.steps[${i}].body`, s.body, { min: 8 });
  });
  checkMd(rep, `${where}.expected`, lab.expected, { min: 8 });
  checkMd(rep, `${where}.verify`, lab.verify, { min: 8 });
  if (!Array.isArray(lab.failures) || lab.failures.length < 3) rep.err(where, 'needs fixes for the 3 most likely failures');
  else lab.failures.forEach((f, i) => {
    if (!isStr(f.symptom)) rep.err(`${where}.failures[${i}]`, 'symptom missing');
    checkMd(rep, `${where}.failures[${i}].fix`, f.fix, { min: 5 });
  });
  checkMd(rep, `${where}.cleanup`, lab.cleanup, { min: 5 });
  checkMd(rep, `${where}.reflection`, lab.reflection, { min: 5 });
  checkMd(rep, `${where}.done`, lab.done, { min: 5 });
  if (root && lab.dir) {
    const d = path.join(root, lab.dir);
    const need = ['README.md', 'starter', 'solution', 'compose.yaml', '.env.example', 'verify.sh', 'verify.ps1', 'expected-output.txt'];
    if (!fs.existsSync(d)) rep.err(where, `lab directory ${lab.dir} does not exist`);
    else for (const n of need) if (!fs.existsSync(path.join(d, n))) rep.err(where, `${lab.dir}/${n} missing (lab conventions, A7)`);
  }
}

export function checkPractical(rep, p, where, root) {
  if (!isStr(p.title)) rep.err(where, 'practical title missing');
  checkMd(rep, `${where}.brief`, p.brief, { min: 30 });
  if (!Array.isArray(p.checklist) || p.checklist.length < 3) rep.err(where, 'practical needs a checklist (3+)');
  checkMd(rep, `${where}.model`, p.model, { min: 40 });
  if (p.dir && root && !fs.existsSync(path.join(root, p.dir))) rep.err(where, `practical directory ${p.dir} missing`);
}

export function checkInterview(rep, qs, ctx) {
  const counts = {};
  const must = new Map();
  for (const q of qs) {
    const where = `interview/${q.id || '?'}`;
    if (!isStr(q.id)) rep.err(where, 'id missing');
    else {
      if (ctx.ids.has(q.id)) rep.err(where, `duplicate id ${q.id}`);
      ctx.ids.add(q.id);
    }
    if (!IQ_CATEGORIES[q.cat]) rep.err(where, `unknown category ${q.cat}`);
    counts[q.cat] = (counts[q.cat] || 0) + 1;
    if (!isStr(q.q)) rep.err(where, 'question text missing');
    checkMd(rep, `${where}.answer`, q.answer, { min: 60 });
    checkMd(rep, `${where}.why`, q.why, { min: 15 });
    if (!Array.isArray(q.followUps) || q.followUps.length !== 2) rep.err(where, 'needs exactly 2 follow-ups');
    else q.followUps.forEach((f, i) => {
      if (!isStr(f.q)) rep.err(`${where}.followUps[${i}]`, 'q missing');
      checkMd(rep, `${where}.followUps[${i}].a`, f.a, { min: 10 });
    });
    if (!['Easy', 'Medium', 'Hard'].includes(q.difficulty)) rep.err(where, 'difficulty must be Easy|Medium|Hard');
    if (!['Concept', 'Design', 'Debugging', 'Coding', 'Scenario', 'Behavioural', 'Trade-off'].includes(q.type)) rep.err(where, `bad type ${q.type}`);
    if (!['Very often', 'Often', 'Sometimes', 'Rarely'].includes(q.freq)) rep.err(where, 'freq must be Very often|Often|Sometimes|Rarely');
    if (!Array.isArray(q.modules) || !q.modules.length) rep.err(where, 'modules: ["m06", ...] missing');
    if (q.mustInclude) {
      if (must.has(q.mustInclude)) rep.err(where, `must-include #${q.mustInclude} appears twice`);
      must.set(q.mustInclude, q.id);
    }
  }
  for (const [cat, [label, n]] of Object.entries(IQ_CATEGORIES)) {
    if ((counts[cat] || 0) < n) rep.err('interview', `${label}: needs ${n} questions, has ${counts[cat] || 0}`);
  }
  for (let i = 1; i <= 33; i++) if (!must.has(i)) rep.err('interview', `must-include question #${i} missing`);
  if (qs.length < 185) rep.err('interview', `needs at least 185 questions (has ${qs.length})`);
}

export function checkGlossary(rep, terms) {
  const seen = new Set();
  if (terms.length < 120) rep.err('glossary', `needs at least 120 terms (has ${terms.length})`);
  for (const t of terms) {
    const where = `glossary/${t.term}`;
    if (!isStr(t.term)) rep.err(where, 'term missing');
    const k = String(t.term).toLowerCase();
    if (seen.has(k)) rep.err(where, 'duplicate term');
    seen.add(k);
    checkMd(rep, `${where}.def`, t.def, { min: 12 });
    if (t.aliases && !Array.isArray(t.aliases)) rep.err(where, 'aliases must be an array');
  }
}

export function checkSourceList(rep, where, list, { needChecked = true } = {}) {
  list.forEach((s, i) => {
    const w = `${where}[${i}]`;
    if (!isStr(s.title || s.item)) rep.err(w, 'title missing');
    if (!/^https:\/\//.test(s.url || '')) rep.err(w, `source url must be https (got ${s.url})`);
    if (needChecked && !/^\d{4}-\d{2}-\d{2}$/.test(s.checked || '')) rep.err(w, 'checked date (YYYY-MM-DD) missing');
  });
}
