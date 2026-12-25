// Loads src/content/**/*.yaml and turns it into COURSE (docs/ARCHITECTURE.md §2).
// Markdown fields become HTML (same field names). Raw YAML is returned too, for the validator.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as yaml from 'js-yaml';
import { createMarkdown, textOf, esc } from './markdown.mjs';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const C = (...p) => path.join(ROOT, 'src', 'content', ...p);
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

export function readYaml(file, issues) {
  try {
    const text = fs.readFileSync(file, 'utf8');
    return yaml.load(text, { filename: rel(file) });
  } catch (e) {
    issues.push({ level: 'error', file: rel(file), msg: `YAML: ${e.message.split('\n')[0]}` });
    return null;
  }
}

const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
const listYaml = (dir) => exists(dir) ? fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).sort().map((f) => path.join(dir, f)) : [];
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

/** Hash of an example tab's inputs (code + command), used to detect stale recordings. */
export function tabSha(tab, codeText) {
  return sha(JSON.stringify({ code: codeText ?? tab.code ?? '', commands: tab.commands ?? null, run: tab.run ?? null }));
}

function readText(p) { return fs.readFileSync(path.join(ROOT, p), 'utf8'); }

/** Walks a folder and returns repo-relative text files (skips build output and binaries). */
export function walkFiles(dirRel, { include = () => true } = {}) {
  const out = [];
  const abs = path.join(ROOT, dirRel);
  if (!exists(abs)) return out;
  const skipDir = new Set(['target', 'node_modules', '.git', 'build', '.gradle', '.idea', 'out']);
  (function walk(d) {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) { if (!skipDir.has(ent.name)) walk(p); continue; }
      const r = rel(p);
      if (/\.(jar|class|png|jpg|jpeg|gif|zip|gz|tgz|ico|pdf|bin)$/i.test(ent.name)) continue;
      if (!include(r)) continue;
      out.push(r);
    }
  })(abs);
  return out.sort();
}

export function loadContent({ dev = false } = {}) {
  const issues = [];
  const raw = { course: null, modules: {}, pages: {}, banks: {} };
  const course = readYaml(C('course.yaml'), issues);
  if (!course) throw new Error('src/content/course.yaml could not be read');
  raw.course = course;

  // ---- facts, sources, presets, glossary (needed by the Markdown context) ----
  const facts = [];
  for (const f of listYaml(C()).filter((f) => /\/facts[^/]*\.ya?ml$/.test(f))) {
    const d = readYaml(f, issues); if (Array.isArray(d)) d.forEach((x) => facts.push({ ...x, _file: rel(f) }));
    else if (d && Array.isArray(d.facts)) d.facts.forEach((x) => facts.push({ ...x, _file: rel(f) }));
  }
  const sources = [];
  for (const f of listYaml(C()).filter((f) => /\/sources[^/]*\.ya?ml$/.test(f))) {
    const d = readYaml(f, issues); const arr = Array.isArray(d) ? d : (d && d.sources) || [];
    arr.forEach((x) => sources.push({ ...x, _file: rel(f) }));
  }
  const presets = {};
  const addPresets = (arr, file) => (arr || []).forEach((p) => {
    if (!p || !p.id) return;
    if (presets[p.id]) issues.push({ level: 'error', file, msg: `duplicate preset id ${p.id}` });
    presets[p.id] = { ...p, _file: file };
  });
  for (const f of listYaml(C()).filter((f) => /\/presets[^/]*\.ya?ml$/.test(f))) {
    const d = readYaml(f, issues); addPresets(Array.isArray(d) ? d : d && d.presets, rel(f));
  }
  const glossary = [];
  for (const f of listYaml(C('reference')).filter((f) => /glossary/.test(f))) {
    const d = readYaml(f, issues); (Array.isArray(d) ? d : (d && d.terms) || []).forEach((x) => glossary.push({ ...x, _file: rel(f) }));
  }

  // Outline from course.yaml
  const outlineLessons = new Map();
  for (const m of course.modules) for (const l of m.lessons) outlineLessons.set(l.id, { ...l, module: m.id });

  const md = createMarkdown({
    facts: new Map(facts.map((f) => [f.id, f])),
    lessons: outlineLessons,
    terms: new Map(glossary.map((t) => [t.id, t])),
  });
  const B = (s) => md.block(s);
  const I = (s) => (s == null ? s : (/\n\s*\n/.test(String(s).trim()) ? md.block(s) : md.inline(String(s).trim())));
  const BI = (s) => (s == null ? s : (String(s).includes('\n') && String(s).trim().includes('\n') ? md.block(s) : md.inline(String(s).trim())));

  const diagrams = {};
  const addDiagrams = (list, file) => (list || []).forEach((d) => {
    if (!d || !d.id) { issues.push({ level: 'error', file, msg: 'diagram without id' }); return; }
    if (diagrams[d.id]) issues.push({ level: 'error', file, msg: `duplicate diagram id ${d.id}` });
    const { caption, ...rest } = d;
    diagrams[d.id] = { ...rest, caption: caption ? md.inline(caption) : undefined, _file: file };
  });

  // ---- questions ----
  function question(q, file) {
    if (!q || typeof q !== 'object') return q;
    const o = { ...q };
    if (o.q != null) o.q = BI(o.q);
    if (o.prompt != null) o.prompt = B(o.prompt);
    if (Array.isArray(o.options)) o.options = o.options.map((x) => ({ ...x, text: I(x.text), why: BI(x.why) }));
    if (Array.isArray(o.items)) o.items = o.items.map((x) => I(x));
    if (Array.isArray(o.pairs)) o.pairs = o.pairs.map((x) => ({ ...x, left: I(x.left), right: I(x.right), why: x.why != null ? BI(x.why) : undefined }));
    for (const k of ['why', 'explain', 'model']) if (o[k] != null) o[k] = B(o[k]);
    if (Array.isArray(o.checklist)) o.checklist = o.checklist.map((x) => I(x));
    return o;
  }
  const questions = (arr, file) => (Array.isArray(arr) ? arr.map((q) => question(q, file)) : arr);

  // ---- example tabs ----
  function exampleTabs(pageId, tabs, file) {
    const recFile = path.join(ROOT, 'generated', 'examples', `${pageId}.json`);
    const rec = exists(recFile) ? JSON.parse(fs.readFileSync(recFile, 'utf8')) : {};
    return (tabs || []).map((t) => {
      const o = { ...t };
      let codeText = o.code;
      if (o.source) {
        try { codeText = readText(o.source); o.code = codeText; }
        catch { issues.push({ level: 'error', file, msg: `${pageId}: example source not found: ${o.source}` }); }
      }
      o.sha = tabSha(t, codeText);
      if (o.note) o.note = B(o.note);
      if (o.run || o.commands) {
        const r = rec[o.id];
        if (r) {
          o.recorded = { output: r.output, exitCode: r.exitCode, ms: r.ms, ranAt: r.ranAt, commands: r.commands, stale: r.sha !== o.sha, java: r.java };
        } else o.recorded = null;
      }
      return o;
    });
  }

  function common(o, file) {
    if (o.simple != null) o.simple = B(o.simple);
    if (o.analogy) o.analogy = { text: B(o.analogy.text), limit: B(o.analogy.limit) };
    if (Array.isArray(o.mistakes)) o.mistakes = o.mistakes.map((m) => ({ mistake: I(m.mistake), fix: B(m.fix) }));
    for (const k of ['production', 'deeper', 'prompt']) if (o[k] != null) o[k] = B(o[k]);
    if (o.interview) o.interview = {
      answer: B(o.interview.answer),
      followups: (o.interview.followups || []).map((f) => ({ q: I(f.q), a: B(f.a) })),
    };
    if (o.recall) o.recall = { line: I(o.recall.line), cards: (o.recall.cards || []).map((c) => ({ front: I(c.front), back: I(c.back) })) };
    if (o.tryit) o.tryit = questions(o.tryit, file);
    if (o.quick) o.quick = questions(o.quick, file);
    if (o.references) o.references = o.references.map((r) => ({ ...r }));
    if (o.notesPrompt) o.notesPrompt = I(o.notesPrompt);
    return o;
  }

  function lesson(d, file, mod) {
    const o = { ...d, module: mod.id, _file: file };
    md.resetIds();
    addDiagrams(d.diagrams, file); delete o.diagrams;
    addPresets(d.presets, file); delete o.presets;
    common(o, file);
    if (o.kind === 'concept' || !o.kind) {
      if (o.how != null) o.how = B(o.how);
      if (o.example) o.example = { ...o.example, intro: B(o.example.intro), after: B(o.example.after), tabs: exampleTabs(o.id, o.example.tabs, file) };
    } else if (o.kind === 'walkthrough') {
      const dz = o.design || {};
      o.design = {
        ...dz,
        requirements: B(dz.requirements), api: B(dz.api), data: B(dz.data), flow: B(dz.flow),
        failures: B(dz.failures), tradeoffs: B(dz.tradeoffs),
        estimates: dz.estimates ? { ...dz.estimates, discussion: B(dz.estimates.discussion) } : dz.estimates,
        deepdives: (dz.deepdives || []).map((x) => ({ ...x, body: B(x.body), learner: x.learner != null ? B(x.learner) : undefined })),
        levels: dz.levels ? { sde1: B(dz.levels.sde1), sde2: B(dz.levels.sde2), senior: B(dz.levels.senior) } : dz.levels,
        rubric: dz.rubric ? Object.fromEntries(Object.entries(dz.rubric).map(([k, v]) => [k, { two: I(v && v.two), four: I(v && v.four) }])) : dz.rubric,
      };
      if (o.example) o.example = { ...o.example, sde2: B(o.example.sde2), senior: B(o.example.senior) };
    } else if (o.kind === 'mc') {
      const h = o.how || {};
      o.how = { ...h, requirements: B(h.requirements), entities: B(h.entities), patterns: B(h.patterns), concurrency: h.concurrency != null ? B(h.concurrency) : undefined };
      if (o.example) {
        const ex = { ...o.example, intro: B(o.example.intro), after: B(o.example.after) };
        ex.files = (o.example.files || []).map((f) => {
          let code = '';
          try { code = readText(f.path); } catch { issues.push({ level: 'error', file, msg: `${o.id}: solution file not found: ${f.path}` }); }
          return { ...f, code, lang: f.lang || (/\.java$/.test(f.path) ? 'java' : /\.xml$/.test(f.path) ? 'xml' : 'text') };
        });
        if (o.example.run) {
          const recFile = path.join(ROOT, 'generated', 'examples', `${o.id}.json`);
          const rec = exists(recFile) ? JSON.parse(fs.readFileSync(recFile, 'utf8')) : {};
          const r = rec.run;
          ex.recorded = r ? { output: r.output, exitCode: r.exitCode, ms: r.ms, ranAt: r.ranAt, java: r.java } : null;
        }
        o.example = ex;
      }
    }
    return o;
  }

  // ---- modules and pages ----
  const modules = [], lessons = {}, labs = {}, reviews = {}, checkpoints = {};
  for (const m of course.modules) {
    const dir = C(m.id);
    const mf = path.join(dir, 'module.yaml');
    const mdata = exists(mf) ? readYaml(mf, issues) : null;
    raw.modules[m.id] = mdata;
    if (!mdata && !dev) issues.push({ level: 'error', file: rel(mf), msg: 'module file missing' });
    const mod = {
      id: m.id, num: m.num, phase: m.phase, title: m.title, short: m.short,
      sessions: m.sessions, lessons: m.lessons.map((l) => l.id), outline: m.lessons,
      lab: m.lab, review: m.review || null, checkpoint: m.checkpoint || null,
      intro: B(mdata && mdata.intro), objectives: ((mdata && mdata.objectives) || []).map((x) => I(x)),
      quiz: questions((mdata && mdata.quiz) || [], rel(mf)), summary: B(mdata && mdata.summary),
      cheatsheets: (mdata && mdata.cheatsheets) || [], references: (mdata && mdata.references) || [],
      relies: (mdata && mdata.relies) || [], ready: !!mdata,
    };
    if (mdata) { addDiagrams(mdata.diagrams, rel(mf)); addPresets(mdata.presets, rel(mf)); }
    modules.push(mod);
    for (const l of m.lessons) {
      const f = path.join(dir, `l${l.id.split('-l')[1]}.yaml`);
      if (!exists(f)) { if (!dev) issues.push({ level: 'error', file: rel(f), msg: `lesson file missing for ${l.id}` }); continue; }
      const d = readYaml(f, issues); if (!d) continue;
      raw.pages[l.id] = { data: d, file: rel(f) };
      lessons[l.id] = lesson(d, rel(f), mod);
    }
    const lf = path.join(dir, 'lab.yaml');
    if (exists(lf)) {
      const d = readYaml(lf, issues);
      if (d) {
        raw.pages[d.id || m.lab] = { data: d, file: rel(lf) };
        addDiagrams(d.diagrams, rel(lf));
        const o = { ...d, _file: rel(lf) }; delete o.diagrams;
        for (const k of ['goal', 'setup', 'expected', 'verify', 'done', 'cleanup']) if (o[k] != null) o[k] = B(o[k]);
        o.steps = (d.steps || []).map((s) => ({ ...s, body: B(s.body) }));
        o.failures = (d.failures || []).map((x) => ({ symptom: I(x.symptom), cause: I(x.cause), fix: B(x.fix) }));
        if (o.reflection) o.reflection = I(o.reflection);
        if (o.tryit) o.tryit = questions(o.tryit, rel(lf));
        o.fileList = d.dir ? walkFiles(d.dir) : [];
        labs[o.id || m.lab] = o;
      }
    } else if (!dev) issues.push({ level: 'error', file: rel(lf), msg: 'lab file missing' });
    for (const kind of ['review', 'checkpoint']) {
      if (!m[kind]) continue;
      const f = path.join(dir, `${kind}.yaml`);
      if (!exists(f)) { if (!dev) issues.push({ level: 'error', file: rel(f), msg: `${kind} file missing` }); continue; }
      const d = readYaml(f, issues); if (!d) continue;
      raw.pages[d.id || m[kind]] = { data: d, file: rel(f) };
      addDiagrams(d.diagrams, rel(f));
      const o = { ...d, _file: rel(f) }; delete o.diagrams;
      if (o.quiz) o.quiz = questions(o.quiz, rel(f));
      if (o.test) o.test = { ...o.test, questions: questions(o.test.questions, rel(f)) };
      for (const k of ['miniround', 'practical']) if (o[k]) {
        const x = o[k];
        o[k] = { ...x, prompt: B(x.prompt), model: B(x.model), checklist: (x.checklist || []).map((c) => I(c)),
          rubric: x.rubric ? Object.fromEntries(Object.entries(x.rubric).map(([kk, v]) => [kk, { two: I(v && v.two), four: I(v && v.four) }])) : undefined };
      }
      if (o.intro) o.intro = B(o.intro);
      (kind === 'review' ? reviews : checkpoints)[o.id || m[kind]] = o;
    }
  }

  // ---- banks ----
  const loadList = (dir, re) => {
    const out = [];
    for (const f of listYaml(dir).filter((f) => re.test(path.basename(f)))) {
      const d = readYaml(f, issues);
      const arr = Array.isArray(d) ? d : (d && (d.items || d.questions || d.prompts || d.drills)) || [];
      arr.forEach((x) => out.push({ ...x, _file: rel(f) }));
      if (d && !Array.isArray(d)) { addDiagrams(d.diagrams, rel(f)); addPresets(d.presets, rel(f)); }
    }
    return out;
  };
  const IV = C('interview');
  const bankQuestions = loadList(IV, /^questions/).map((q) => ({
    ...q, q: I(q.q), answer: B(q.answer), why: B(q.why), frequencyNote: q.frequencyNote ? I(q.frequencyNote) : undefined,
    followups: (q.followups || []).map((f) => ({ q: I(f.q), a: B(f.a) })),
  }));
  const drills = loadList(IV, /^drills/).map((d) => ({
    ...d, symptom: B(d.symptom), context: B(d.context), walkthrough: B(d.walkthrough),
    questions: (d.questions || []).map((x) => I(x)), clues: (d.clues || []).map((x) => I(x)),
  }));
  const prompts = loadList(IV, /^prompts/).map((p) => ({ ...p, prompt: B(p.prompt), focus: p.focus ? I(p.focus) : undefined, sde2: B(p.sde2), senior: B(p.senior), checklist: (p.checklist || []).map((c) => I(c)) }));
  let interviewMeta = {};
  for (const f of listYaml(IV).filter((f) => /^(meta|formats|rubric|behavioural|companies)/.test(path.basename(f)))) {
    const d = readYaml(f, issues); if (d && typeof d === 'object' && !Array.isArray(d)) interviewMeta = { ...interviewMeta, ...d };
    else if (Array.isArray(d)) interviewMeta[path.basename(f).replace(/\.ya?ml$/, '')] = d;
  }
  const mdDeep = (v, key) => {
    // Interview meta: convert fields named in MD_KEYS to HTML, recursively.
    const MD_KEYS = new Set(['body', 'note', 'notes', 'how', 'model', 'answer', 'intro', 'description', 'details', 'summary']);
    if (Array.isArray(v)) return v.map((x) => mdDeep(x, key));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' && MD_KEYS.has(k) ? B(x) : mdDeep(x, k)]));
    return v;
  };
  interviewMeta = mdDeep(interviewMeta);

  const projects = [];
  for (const f of listYaml(C('projects'))) {
    const d = readYaml(f, issues); if (!d) continue;
    addDiagrams(d.diagrams, rel(f));
    const o = { ...d, _file: rel(f) }; delete o.diagrams;
    o.problem = B(d.problem); o.publish = B(d.publish);
    o.readmeText = d.readme || ''; o.readme = B(d.readme);
    o.features = (d.features || []).map((x) => I(x));
    o.acceptance = (d.acceptance || []).map((x) => I(x));
    o.stretch = (d.stretch || []).map((x) => I(x));
    o.milestones = (d.milestones || []).map((m) => ({ ...m, items: (m.items || []).map((x) => I(x)) }));
    o.rubric = (d.rubric || []).map((r) => ({ criterion: I(r.criterion), two: I(r.two), four: I(r.four) }));
    if (d.stories) o.stories = d.stories.map((s) => ({ ...s, prompt: I(s.prompt) }));
    projects.push(o);
  }
  projects.sort((a, b) => String(a.id).localeCompare(String(b.id)));

  const cheatsheets = [];
  for (const f of listYaml(C('reference', 'cheatsheets'))) {
    const d = readYaml(f, issues); if (!d) continue;
    for (const cs of (Array.isArray(d) ? d : [d])) {
      addDiagrams(cs.diagrams, rel(f));
      const o = { ...cs, _file: rel(f) }; delete o.diagrams;
      o.body = B(cs.body); cheatsheets.push(o);
    }
  }
  const commands = [];
  for (const f of listYaml(C('reference')).filter((f) => /commands/.test(f))) {
    const d = readYaml(f, issues); (Array.isArray(d) ? d : (d && d.commands) || []).forEach((x) => commands.push({ ...x, note: I(x.note), _file: rel(f) }));
  }
  let calibration = {};
  const calFile = C('reference', 'calibration.yaml');
  if (exists(calFile)) {
    const d = readYaml(calFile, issues) || {};
    addDiagrams(d.diagrams, rel(calFile));
    calibration = { ...d, prompt: B(d.prompt), intro: B(d.intro), notes: B(d.notes),
      answers: d.answers ? { sde1: B(d.answers.sde1), sde2: B(d.answers.sde2), senior: B(d.answers.senior) } : {} };
    delete calibration.diagrams;
  }
  const glossaryOut = glossary.map((g) => ({ ...g, def: I(g.def) })).sort((a, b) => String(a.term).localeCompare(String(b.term), 'en'));

  // ---- files offered for download (labs, machine-coding folders, examples shown on pages) ----
  const files = {};
  const addFile = (p) => { try { files[p] = readText(p); } catch { /* missing files are reported by the validator */ } };
  for (const lab of Object.values(labs)) for (const p of lab.fileList || []) addFile(p);
  for (const l of Object.values(lessons)) if (l.kind === 'mc' && l.mc && l.mc.dir) for (const p of walkFiles(l.mc.dir)) addFile(p);
  for (const pr of projects) if (pr.dir) for (const p of walkFiles(pr.dir)) addFile(p);

  // ---- sessions, orders, phases ----
  const sessions = course.sessions.map((s) => ({ ...s }));
  const phases = course.phases.map((p) => ({ ...p }));

  // ---- search index ----
  const search = [];
  const add = (t, k, r, s, w) => search.push({ t: textOf(t), k, r, s: textOf(s).slice(0, 160), w: w ? textOf(w).slice(0, 400) : undefined });
  for (const m of modules) add(`${m.num}. ${m.title}`, 'Module', `#/learn/${m.id}`, m.intro);
  for (const l of Object.values(lessons)) {
    const kindLabel = l.kind === 'walkthrough' ? 'Walkthrough' : l.kind === 'mc' ? 'Machine coding' : 'Lesson';
    add(`${l.num} ${l.title}`, kindLabel, `#/learn/${l.module}/${l.id}`, l.simple, [l.recall && l.recall.line, (l.topics || []).join(' ')].join(' '));
  }
  for (const lab of Object.values(labs)) add(lab.title, 'Lab', `#/lab/${lab.id}`, lab.goal);
  for (const q of bankQuestions) add(q.q, 'Interview question', `#/interview/q/${q.id}`, q.answer, q.category);
  for (const g of glossaryOut) add(g.term, 'Glossary', `#/glossary/${g.id}`, g.def, (g.aliases || []).join(' '));
  for (const c of cheatsheets) add(c.title, 'Cheat sheet', `#/reference/${c.id}`, c.body);
  for (const c of commands) add(c.title, 'Command', `#/commands#${c.id}`, c.cmd, c.group);
  for (const p of prompts) add(p.title, 'Design prompt', `#/interview/prompts/${p.id}`, p.prompt, (p.tags || []).join(' '));
  for (const d of drills) add(d.title, 'Drill', `#/practice/drills/${d.id}`, d.symptom);
  for (const p of projects) add(`${p.id.toUpperCase()} ${p.title}`, 'Project', `#/projects/${p.id}`, p.problem);

  const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === '_file' ? undefined : v)));
  const COURSE = {
    meta: {
      title: course.title, subtitle: course.subtitle, storageKey: course.storageKey, schemaVersion: 1,
      builtAt: new Date().toISOString(), factsDated: course.factsDated, checkedAt: course.checkedAt || null, java: '25', dev,
      counts: {
        sessions: sessions.length, lessons: Object.keys(lessons).length,
        walkthroughs: Object.values(lessons).filter((l) => l.kind === 'walkthrough').length,
        mc: Object.values(lessons).filter((l) => l.kind === 'mc').length,
        labs: Object.keys(labs).length, questions: bankQuestions.length, glossary: glossaryOut.length,
        cards: Object.values(lessons).reduce((n, l) => n + ((l.recall && l.recall.cards) || []).length, 0),
      },
    },
    phases, modules, sessions, orders: course.orders, paces: course.paces,
    lessons, labs, reviews, checkpoints, diagrams,
    questions: bankQuestions, drills, prompts,
    interview: interviewMeta, projects, cheatsheets, glossary: glossaryOut, commands,
    facts: facts.map((f) => ({ ...f })), sources: sources.map((s) => ({ ...s })), calibration,
    presets, files, search,
  };
  return { course: strip(COURSE), courseWithFiles: COURSE, raw, issues, refs: md.refs, facts, presets, diagrams };
}
