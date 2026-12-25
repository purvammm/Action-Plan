// Loads src/content/**/*.yaml and turns it into COURSE (docs/ARCHITECTURE.md §2).
// Markdown fields become HTML (same field names). Raw YAML is returned too, for the validator.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import { createMarkdown, textOf } from './markdown.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const relTo = (root, p) => path.relative(root, p).split(path.sep).join('/');
const posix = (p) => String(p).replace(/\\/g, '/');

export function readYaml(file, issues, root = ROOT) {
  try {
    const text = fs.readFileSync(file, 'utf8');
    if (!text.trim()) return undefined;   // an empty file (the validator reports it)
    return yaml.load(text, { filename: relTo(root, file) });
  } catch (e) {
    issues.push({ level: 'error', file: relTo(root, file), rule: 'yaml', msg: `YAML: ${e.message.split('\n')[0]}` });
    return null;
  }
}

const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
const listYaml = (dir) => exists(dir) ? fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f)).sort().map((f) => path.join(dir, f)) : [];
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);

/**
 * Hash of an example tab's inputs (code + commands + run), used to detect stale recordings.
 * `files` (optional) is folderDigest() of the folder the runner copies, so a change to a helper file next to
 * the shown source also makes the recording stale. Without it the hash is exactly the original
 * { code, commands, run } hash (JSON.stringify drops the undefined key).
 */
export function tabSha(tab, codeText, files) {
  return sha(JSON.stringify({ code: codeText ?? tab.code ?? '', commands: tab.commands ?? null, run: tab.run ?? null, files }));
}

const SKIP_DIRS = new Set(['target', 'node_modules', '.git', 'build', '.gradle', '.idea', 'out', '.mvn-cache']);
const BINARY = /\.(jar|class|png|jpg|jpeg|gif|webp|zip|gz|tgz|ico|pdf|bin)$/i;

/** Walks a folder and returns root-relative text files (skips build output and binaries). */
export function walkFiles(dirRel, { include = () => true, root = ROOT } = {}) {
  const out = [];
  const abs = path.join(root, dirRel);
  if (!exists(abs) || !fs.statSync(abs).isDirectory()) return out;
  (function walk(d) {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) { if (!SKIP_DIRS.has(ent.name)) walk(p); continue; }
      const r = relTo(root, p);
      if (BINARY.test(ent.name)) continue;
      if (!include(r)) continue;
      out.push(r);
    }
  })(abs);
  return out.sort();
}

/**
 * Digest of the files in a folder (relative paths and contents; build output, binaries and Markdown
 * documentation skipped). Undefined when the folder is missing, is the project root, or holds more than
 * 2,000 files (then only the shown code counts).
 */
export function folderDigest(dirRel, root = ROOT) {
  if (dirRel == null) return undefined;
  const norm = path.posix.normalize(posix(dirRel)).replace(/\/+$/, '');
  if (!norm || norm === '.' || norm.startsWith('..')) return undefined;
  const files = walkFiles(norm, { root, include: (r) => !/\.md$/i.test(r) });
  if (!files.length || files.length > 2000) return undefined;
  const h = crypto.createHash('sha256');
  for (const f of files) { h.update(f.slice(norm.length + 1)); h.update('\0'); h.update(fs.readFileSync(path.join(root, f))); h.update('\0'); }
  return h.digest('hex').slice(0, 16);
}

/** The folder that holds a whole example, for a source path (AUTHORING §2 layout). */
export function exampleBase(source) {
  const p = path.posix.normalize(posix(source));
  const parts = p.split('/');
  if (parts[0] === 'examples' && parts.length >= 5) return parts.slice(0, 4).join('/');     // examples/mNN/lN/<name>
  if (parts[0] === 'labs' && parts[1] === 'mc' && parts.length >= 4) return parts.slice(0, 3).join('/');  // labs/mc/NN-problem
  if (parts[0] === 'labs' && parts.length >= 3) return parts.slice(0, 2).join('/');         // labs/mNN-name
  return path.posix.dirname(p);
}

export const RUN_ROOTS = ['examples/', 'labs/'];

/**
 * Where the example runner works for a runnable tab or a machine-coding `example.run` ({ run } only):
 *   copyDir  the folder copied to the work directory (relative to the project root; under examples/ or labs/), or null
 *   runDir   where the command runs, relative to the copy ('' = the top of the copy)
 *   error    set when the layout cannot be resolved
 * Without `run.cwd` the command runs in the source file's folder inside a copy of the whole example folder
 * (examples/mNN/lN/<name>, labs/mc/NN-problem or labs/mNN-name). `run.cwd` is looked up relative to that
 * copy, then to the source file's folder, then to the project root (for example labs/mc/01-lru-cache/solution).
 */
export function exampleLayout(tab, root = ROOT) {
  const run = (tab && tab.run && typeof tab.run === 'object') ? tab.run : {};
  const src = tab && typeof tab.source === 'string' && tab.source.trim() ? path.posix.normalize(posix(tab.source.trim())) : null;
  const srcDir = src ? path.posix.dirname(src) : null;
  const base = src ? exampleBase(src) : null;
  const isDir = (p) => { try { return fs.statSync(path.join(root, p)).isDirectory(); } catch { return false; } };
  let target = null;
  if (run.cwd != null && String(run.cwd).trim() !== '') {
    const cwd = posix(String(run.cwd).trim()).replace(/\/+$/, '') || '.';
    const candidates = [];
    if (base) candidates.push(path.posix.join(base, cwd));
    if (srcDir) candidates.push(path.posix.join(srcDir, cwd));
    candidates.push(path.posix.normalize(cwd));
    const seen = [...new Set(candidates.map((c) => path.posix.normalize(c)))];
    target = seen.find((c) => c !== '.' && !c.startsWith('..') && isDir(c));
    if (!target) return { copyDir: null, runDir: '', error: `run.cwd "${run.cwd}" is not a folder (looked for ${seen.join(', ')})` };
  }
  let copyDir = null, runDir = '';
  if (target) {
    if (base && (target === base || target.startsWith(base + '/'))) { copyDir = base; runDir = path.posix.relative(base, target); }
    else { copyDir = target; runDir = ''; }
  } else if (base) { copyDir = base; runDir = path.posix.relative(base, srcDir); }
  if (copyDir && !RUN_ROOTS.some((r) => copyDir.startsWith(r))) {
    return { copyDir: null, runDir: '', error: `the example folder ${copyDir} is outside ${RUN_ROOTS.join(' and ')}; examples run from a copy of a folder there` };
  }
  return { copyDir, runDir };
}

/** The folder the example runner copies for a runnable tab (see exampleLayout). */
export function exampleDir(tab, root = ROOT) { return exampleLayout(tab, root).copyDir; }

/** The sha the runner records and the loader compares, for a raw example tab. */
export function exampleSha(tab, root = ROOT) {
  let codeText = tab.code;
  if (tab.source) { try { codeText = fs.readFileSync(path.join(root, tab.source), 'utf8'); } catch { codeText = tab.code; } }
  const runnable = !!(tab.run || tab.commands);
  return tabSha(tab, codeText, runnable ? folderDigest(exampleLayout(tab, root).copyDir, root) : undefined);
}

/** The sha of a machine-coding `example.run`: the run object plus a digest of its `cwd` folder. */
export function runSha(run, root = ROOT) {
  const dir = run && typeof run === 'object' ? exampleLayout({ run }, root).copyDir : null;
  return sha(JSON.stringify({ run: run ?? null, files: folderDigest(dir, root) }));
}

/**
 * Loads src/content/**.yaml under `root` (default: this repository) and builds COURSE.
 * `root` is a project root holding src/content, examples/, labs/, generated/ and research/ (tests point it
 * at tests/fixtures/content). Returns { course, courseWithFiles, raw, issues, refs, facts, presets, diagrams, root }.
 * Missing files are reported here only in full (non-dev) loads; the validator reports them in both modes.
 */
export function loadContent({ dev = false, root = ROOT } = {}) {
  root = path.resolve(root);
  const C = (...p) => path.join(root, 'src', 'content', ...p);
  const rel = (p) => relTo(root, p);
  const readText = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const issues = [];
  // raw: the YAML as written, for the validator. files: every YAML file read (path → data).
  const raw = { course: null, modules: {}, pages: {}, banks: {}, files: {}, root };
  const readYaml1 = (f) => { const d = readYaml(f, issues, root); raw.files[rel(f)] = d; return d; };
  const bank = (name, data, file) => { (raw.banks[name] = raw.banks[name] || []).push({ data, file }); };
  const missing = (file, id, msg) => issues.push({ level: 'error', file, id, rule: 'missing', msg });
  if (!exists(C('course.yaml'))) throw new Error(`${rel(C('course.yaml'))} not found`);
  const course = readYaml1(C('course.yaml'));
  if (!course) throw new Error(`${rel(C('course.yaml'))} could not be read: ${issues.map((i) => i.msg).join('; ')}`);
  raw.course = course;

  // ---- facts, sources, presets, glossary (needed by the Markdown context) ----
  const facts = [];
  for (const f of listYaml(C()).filter((f) => /\/facts[^/]*\.ya?ml$/.test(f))) {
    const d = readYaml1(f);
    const arr = Array.isArray(d) ? d : (d && Array.isArray(d.facts) ? d.facts : []);
    arr.forEach((x) => { facts.push({ ...x, _file: rel(f) }); bank('facts', x, rel(f)); });
  }
  const sources = [];
  for (const f of listYaml(C()).filter((f) => /\/sources[^/]*\.ya?ml$/.test(f))) {
    const d = readYaml1(f); const arr = Array.isArray(d) ? d : (d && d.sources) || [];
    arr.forEach((x) => { sources.push({ ...x, _file: rel(f) }); bank('sources', x, rel(f)); });
  }
  // Presets and diagrams: the first definition of an id wins; the validator reports duplicates.
  const presets = {};
  const addPresets = (arr, file) => (Array.isArray(arr) ? arr : []).forEach((p) => {
    bank('presets', p, file);
    if (!p || !p.id || presets[p.id]) return;
    presets[p.id] = { ...p, _file: file };
  });
  for (const f of listYaml(C()).filter((f) => /\/presets[^/]*\.ya?ml$/.test(f))) {
    const d = readYaml1(f); addPresets(Array.isArray(d) ? d : d && d.presets, rel(f));
  }
  const glossary = [];
  for (const f of listYaml(C('reference')).filter((f) => /glossary/.test(path.basename(f)))) {
    const d = readYaml1(f);
    (Array.isArray(d) ? d : (d && d.terms) || []).forEach((x) => { glossary.push({ ...x, _file: rel(f) }); bank('glossary', x, rel(f)); });
  }

  // Outline from course.yaml
  const outlineLessons = new Map();
  for (const m of course.modules || []) for (const l of m.lessons || []) outlineLessons.set(l.id, { ...l, module: m.id });

  const md = createMarkdown({
    facts: new Map(facts.filter((f) => f && f.id).map((f) => [f.id, f])),
    lessons: outlineLessons,
    terms: new Map(glossary.filter((t) => t && t.id).map((t) => [t.id, t])),
  });
  const B = (s) => md.block(s);
  const I = (s) => (s == null ? s : (/\n\s*\n/.test(String(s).trim()) ? md.block(s) : md.inline(String(s).trim())));
  const BI = (s) => (s == null ? s : (String(s).includes('\n') && String(s).trim().includes('\n') ? md.block(s) : md.inline(String(s).trim())));

  const diagrams = {};
  const addDiagrams = (list, file) => (Array.isArray(list) ? list : []).forEach((d) => {
    bank('diagrams', d, file);
    if (!d || typeof d !== 'object' || !d.id || diagrams[d.id]) return;
    const { caption, ...rest } = d;
    diagrams[d.id] = { ...rest, caption: caption ? md.inline(caption) : undefined, _file: file };
  });

  // ---- questions ----
  function question(q) {
    if (!q || typeof q !== 'object') return q;
    const o = { ...q };
    if (o.q != null) o.q = BI(o.q);
    if (o.prompt != null) o.prompt = B(o.prompt);
    if (Array.isArray(o.options)) o.options = o.options.map((x) => (x && typeof x === 'object' ? { ...x, text: I(x.text), why: BI(x.why) } : x));
    if (Array.isArray(o.items)) o.items = o.items.map((x) => I(x));
    if (Array.isArray(o.pairs)) o.pairs = o.pairs.map((x) => (x && typeof x === 'object' ? { ...x, left: I(x.left), right: I(x.right), why: x.why != null ? BI(x.why) : undefined } : x));
    for (const k of ['why', 'explain', 'model']) if (o[k] != null) o[k] = B(o[k]);
    if (Array.isArray(o.checklist)) o.checklist = o.checklist.map((x) => I(x));
    return o;
  }
  const questions = (arr) => (Array.isArray(arr) ? arr.map((q) => question(q)) : arr);

  // ---- example tabs ----
  function readRecording(pageId) {
    const recFile = path.join(root, 'generated', 'examples', `${pageId}.json`);
    if (!exists(recFile)) return {};
    try { return JSON.parse(fs.readFileSync(recFile, 'utf8')) || {}; }
    catch (e) { issues.push({ level: 'error', file: rel(recFile), id: pageId, rule: 'examples', msg: `recording is not valid JSON (${e.message}); re-run node tools/run-examples.mjs --only ${pageId}` }); return {}; }
  }

  function exampleTabs(pageId, tabs, file) {
    const rec = readRecording(pageId);
    return (Array.isArray(tabs) ? tabs : []).map((t, i) => {
      if (!t || typeof t !== 'object') return t;
      const o = { ...t };
      if (o.source) {
        try { o.code = readText(o.source); }
        catch { issues.push({ level: 'error', file, id: pageId, rule: 'examples', field: `example.tabs[${i}].source`, msg: `example.tabs[${i}]${t.id ? ` (${t.id})` : ''}.source: file not found: ${o.source} (paths are relative to the repository root)` }); }
      }
      o.sha = exampleSha(t, root);
      if (o.note) o.note = B(o.note);
      if (o.run || o.commands) {
        const r = o.id != null ? rec[o.id] : null;
        if (r && typeof r === 'object') {
          o.recorded = { output: r.output, exitCode: r.exitCode, ms: r.ms, ranAt: r.ranAt, commands: r.commands, summary: r.summary, stale: r.sha !== o.sha, java: r.java };
        } else o.recorded = null;
      }
      return o;
    });
  }

  function common(o) {
    if (o.simple != null) o.simple = B(o.simple);
    if (o.analogy && typeof o.analogy === 'object') o.analogy = { text: B(o.analogy.text), limit: B(o.analogy.limit) };
    if (Array.isArray(o.mistakes)) o.mistakes = o.mistakes.map((m) => ({ mistake: I(m && m.mistake), fix: B(m && m.fix) }));
    for (const k of ['production', 'deeper', 'prompt']) if (o[k] != null) o[k] = B(o[k]);
    if (o.interview && typeof o.interview === 'object') o.interview = {
      answer: B(o.interview.answer),
      followups: (Array.isArray(o.interview.followups) ? o.interview.followups : []).map((f) => ({ q: I(f && f.q), a: B(f && f.a) })),
    };
    if (o.recall && typeof o.recall === 'object') o.recall = { line: I(o.recall.line), cards: (Array.isArray(o.recall.cards) ? o.recall.cards : []).map((c) => ({ front: I(c && c.front), back: I(c && c.back) })) };
    if (o.tryit) o.tryit = questions(o.tryit);
    if (o.quick) o.quick = questions(o.quick);
    if (Array.isArray(o.references)) o.references = o.references.map((r) => ({ ...r }));
    if (o.notesPrompt) o.notesPrompt = I(o.notesPrompt);
    return o;
  }

  function lesson(d, file, mod) {
    const o = { ...d, module: mod.id, _file: file };
    md.resetIds();
    addDiagrams(d.diagrams, file); delete o.diagrams;
    addPresets(d.presets, file); delete o.presets;
    common(o);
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
        deepdives: (Array.isArray(dz.deepdives) ? dz.deepdives : []).map((x) => ({ ...x, body: B(x && x.body), learner: x && x.learner != null ? B(x.learner) : undefined })),
        levels: dz.levels ? { sde1: B(dz.levels.sde1), sde2: B(dz.levels.sde2), senior: B(dz.levels.senior) } : dz.levels,
        rubric: dz.rubric ? Object.fromEntries(Object.entries(dz.rubric).map(([k, v]) => [k, { two: I(v && v.two), four: I(v && v.four) }])) : dz.rubric,
      };
      if (o.example) o.example = {
        ...o.example, sde2: B(o.example.sde2), senior: B(o.example.senior),
        // Optional runnable demonstrations (AUTHORING §4): shown after the model answers.
        intro: o.example.intro != null ? B(o.example.intro) : undefined,
        after: o.example.after != null ? B(o.example.after) : undefined,
        tabs: Array.isArray(o.example.tabs) ? exampleTabs(o.id, o.example.tabs, file) : undefined,
      };
    } else if (o.kind === 'mc') {
      const h = o.how || {};
      o.how = { ...h, requirements: B(h.requirements), entities: B(h.entities), patterns: B(h.patterns), concurrency: h.concurrency != null ? B(h.concurrency) : undefined };
      if (o.example) {
        const ex = { ...o.example, intro: B(o.example.intro), after: B(o.example.after) };
        ex.files = (Array.isArray(o.example.files) ? o.example.files : []).map((f, i) => {
          const fp = f && typeof f === 'object' ? f.path : f;
          let code = '';
          try { code = readText(fp); } catch { issues.push({ level: 'error', file, id: o.id, rule: 'mc', field: `example.files[${i}].path`, msg: `example.files[${i}].path: solution file not found: ${fp} (paths are relative to the repository root)` }); }
          return { ...(f && typeof f === 'object' ? f : { path: fp }), code, lang: (f && f.lang) || (/\.java$/.test(fp) ? 'java' : /\.xml$/.test(fp) ? 'xml' : 'text') };
        });
        if (o.example.run) {
          const r = readRecording(o.id).run;
          ex.sha = runSha(o.example.run, root);
          ex.recorded = r && typeof r === 'object'
            ? { output: r.output, exitCode: r.exitCode, ms: r.ms, ranAt: r.ranAt, java: r.java, summary: r.summary, stale: r.sha !== ex.sha }
            : null;
        }
        o.example = ex;
      }
    }
    return o;
  }

  // ---- modules and pages ----
  // Each page is converted inside a guard: malformed YAML (for example a list where an object belongs) is
  // reported as an issue and the page is left out of COURSE; the validator reports the details from `raw`.
  const guard = (file, id, fn) => {
    try { return fn(); }
    catch (e) { issues.push({ level: 'error', file, id, rule: 'shape', msg: `could not be processed (${e.message}); check the field types against docs/AUTHORING.md` }); return undefined; }
  };
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  const modules = [], lessons = {}, labs = {}, reviews = {}, checkpoints = {};
  for (const m of course.modules || []) {
    const dir = C(m.id);
    const mf = path.join(dir, 'module.yaml');
    const mdataRaw = exists(mf) ? readYaml1(mf) : null;
    const mdata = isObj(mdataRaw) ? mdataRaw : null;
    raw.modules[m.id] = mdata;
    if (!exists(mf) && !dev) missing(rel(mf), m.id, `module file missing: create ${rel(mf)} (AUTHORING §9)`);
    const mod = guard(rel(mf), m.id, () => ({
      id: m.id, num: m.num, phase: m.phase, title: m.title, short: m.short,
      sessions: m.sessions, lessons: (m.lessons || []).map((l) => l.id), outline: m.lessons || [],
      lab: m.lab, review: m.review || null, checkpoint: m.checkpoint || null,
      intro: B(mdata && mdata.intro), objectives: ((mdata && mdata.objectives) || []).map((x) => I(x)),
      quiz: questions((mdata && mdata.quiz) || []), summary: B(mdata && mdata.summary),
      cheatsheets: (mdata && mdata.cheatsheets) || [], references: (mdata && mdata.references) || [],
      relies: (mdata && mdata.relies) || [], ready: !!mdata,
    })) || {
      id: m.id, num: m.num, phase: m.phase, title: m.title, short: m.short, sessions: m.sessions,
      lessons: (m.lessons || []).map((l) => l.id), outline: m.lessons || [], lab: m.lab, review: m.review || null,
      checkpoint: m.checkpoint || null, intro: '', objectives: [], quiz: [], summary: '', cheatsheets: [], references: [], relies: [], ready: false,
    };
    if (mdata) { addDiagrams(mdata.diagrams, rel(mf)); addPresets(mdata.presets, rel(mf)); }
    modules.push(mod);
    for (const l of m.lessons || []) {
      const f = path.join(dir, `l${String(l.id).split('-l')[1]}.yaml`);
      if (!exists(f)) { if (!dev) missing(rel(f), l.id, `lesson file missing for ${l.id}: create ${rel(f)} (AUTHORING §3–§5)`); continue; }
      const d = readYaml1(f); if (!isObj(d)) continue;
      raw.pages[l.id] = { data: d, file: rel(f) };
      const o = guard(rel(f), l.id, () => lesson(d, rel(f), mod));
      if (o) lessons[l.id] = o;
    }
    const lf = path.join(dir, 'lab.yaml');
    if (exists(lf)) {
      const d = readYaml1(lf);
      if (isObj(d)) {
        const labId = d.id || m.lab;
        raw.pages[labId] = { data: d, file: rel(lf) };
        addDiagrams(d.diagrams, rel(lf));
        const o = guard(rel(lf), labId, () => {
          const x = { ...d, _file: rel(lf) }; delete x.diagrams;
          for (const k of ['goal', 'setup', 'expected', 'verify', 'done', 'cleanup']) if (x[k] != null) x[k] = B(x[k]);
          x.steps = (Array.isArray(d.steps) ? d.steps : []).map((s) => ({ ...s, body: B(s && s.body) }));
          x.failures = (Array.isArray(d.failures) ? d.failures : []).map((y) => ({ symptom: I(y && y.symptom), cause: I(y && y.cause), fix: B(y && y.fix) }));
          if (x.reflection) x.reflection = I(x.reflection);
          if (x.tryit) x.tryit = questions(x.tryit);
          x.fileList = labFiles(d, root);
          return x;
        });
        if (o) labs[labId] = o;
      }
    } else if (m.lab && !dev) missing(rel(lf), m.lab, `lab file missing: create ${rel(lf)} (AUTHORING §10)`);
    for (const kind of ['review', 'checkpoint']) {
      if (!m[kind]) continue;
      const f = path.join(dir, `${kind}.yaml`);
      if (!exists(f)) { if (!dev) missing(rel(f), m[kind], `${kind} file missing: create ${rel(f)} (AUTHORING §11)`); continue; }
      const d = readYaml1(f); if (!isObj(d)) continue;
      const pid = d.id || m[kind];
      raw.pages[pid] = { data: d, file: rel(f) };
      addDiagrams(d.diagrams, rel(f));
      const o = guard(rel(f), pid, () => {
        const x = { ...d, _file: rel(f) }; delete x.diagrams;
        if (x.quiz) x.quiz = questions(x.quiz);
        if (x.test) x.test = { ...x.test, questions: questions(x.test.questions) };
        for (const k of ['miniround', 'practical']) if (x[k]) {
          const y = x[k];
          x[k] = { ...y, prompt: B(y.prompt), model: B(y.model), checklist: (Array.isArray(y.checklist) ? y.checklist : []).map((c) => I(c)),
            rubric: y.rubric ? Object.fromEntries(Object.entries(y.rubric).map(([kk, v]) => [kk, { two: I(v && v.two), four: I(v && v.four) }])) : undefined };
        }
        if (x.intro) x.intro = B(x.intro);
        return x;
      });
      if (o) (kind === 'review' ? reviews : checkpoints)[pid] = o;
    }
  }

  // ---- banks ----
  // Items that cannot be converted (wrong shape) are reported and left out; the validator explains why.
  const mapItems = (name, arr, fn) => {
    const out = [];
    for (const x of arr) {
      if (!isObj(x)) { issues.push({ level: 'error', file: x && x._file, rule: 'shape', msg: `${name}: an item is not a mapping (${JSON.stringify(x).slice(0, 60)})` }); continue; }
      const o = guard(x._file, x.id, () => fn(x));
      if (o) out.push(o);
    }
    return out;
  };
  const loadList = (dir, re, name) => {
    const out = [];
    for (const f of listYaml(dir).filter((f) => re.test(path.basename(f)))) {
      const d = readYaml1(f);
      const arr = Array.isArray(d) ? d : (d && (d.items || d.questions || d.prompts || d.drills)) || [];
      arr.forEach((x) => { bank(name, x, rel(f)); out.push(isObj(x) ? { ...x, _file: rel(f) } : x); });
      if (isObj(d)) { addDiagrams(d.diagrams, rel(f)); addPresets(d.presets, rel(f)); }
    }
    return out;
  };
  const IV = C('interview');
  const bankQuestions = mapItems('questions', loadList(IV, /^questions/, 'questions'), (q) => ({
    ...q, q: I(q.q), answer: B(q.answer), why: B(q.why), frequencyNote: q.frequencyNote ? I(q.frequencyNote) : undefined,
    followups: (Array.isArray(q.followups) ? q.followups : []).map((f) => ({ q: I(f && f.q), a: B(f && f.a) })),
  }));
  const drills = mapItems('drills', loadList(IV, /^drills/, 'drills'), (d) => ({
    ...d, symptom: B(d.symptom), context: B(d.context), walkthrough: B(d.walkthrough),
    questions: (Array.isArray(d.questions) ? d.questions : []).map((x) => I(x)), clues: (Array.isArray(d.clues) ? d.clues : []).map((x) => I(x)),
  }));
  const prompts = mapItems('prompts', loadList(IV, /^prompts/, 'prompts'), (p) => ({ ...p, prompt: B(p.prompt), focus: p.focus ? I(p.focus) : undefined, sde2: B(p.sde2), senior: B(p.senior), checklist: (Array.isArray(p.checklist) ? p.checklist : []).map((c) => I(c)) }));
  let interviewMeta = {};
  for (const f of listYaml(IV).filter((f) => /^(meta|formats|rubric|behavioural|companies)/.test(path.basename(f)))) {
    const d = readYaml1(f);
    if (isObj(d)) { interviewMeta = { ...interviewMeta, ...d }; addDiagrams(d.diagrams, rel(f)); delete interviewMeta.diagrams; }
    else if (Array.isArray(d)) interviewMeta[path.basename(f).replace(/\.ya?ml$/, '')] = d;
    bank('interview', d, rel(f));
  }
  const mdDeep = (v) => {
    // Interview meta: convert fields named in MD_KEYS to HTML, recursively.
    const MD_KEYS = new Set(['body', 'note', 'notes', 'how', 'model', 'answer', 'intro', 'description', 'details', 'summary']);
    if (Array.isArray(v)) return v.map((x) => mdDeep(x));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' && MD_KEYS.has(k) ? B(x) : mdDeep(x)]));
    return v;
  };
  interviewMeta = mdDeep(interviewMeta);

  const projects = [];
  for (const f of listYaml(C('projects'))) {
    const d = readYaml1(f); if (!isObj(d)) continue;
    bank('projects', d, rel(f));
    addDiagrams(d.diagrams, rel(f));
    const o = guard(rel(f), d.id, () => {
      const x = { ...d, _file: rel(f) }; delete x.diagrams;
      x.problem = B(d.problem); x.publish = B(d.publish);
      x.readmeText = d.readme || ''; x.readme = B(d.readme);
      x.features = (d.features || []).map((y) => I(y));
      x.acceptance = (d.acceptance || []).map((y) => I(y));
      x.stretch = (d.stretch || []).map((y) => I(y));
      x.milestones = (d.milestones || []).map((m) => ({ ...m, items: (m.items || []).map((y) => I(y)) }));
      x.rubric = (d.rubric || []).map((r) => ({ criterion: I(r.criterion), two: I(r.two), four: I(r.four) }));
      if (d.stories) x.stories = d.stories.map((st) => ({ ...st, prompt: I(st.prompt) }));
      return x;
    });
    if (o) projects.push(o);
  }
  projects.sort((a, b) => String(a.id).localeCompare(String(b.id)));

  const cheatsheets = [];
  for (const f of listYaml(C('reference', 'cheatsheets'))) {
    const d = readYaml1(f); if (!d) continue;
    for (const cs of (Array.isArray(d) ? d : [d])) {
      bank('cheatsheets', cs, rel(f));
      if (!isObj(cs)) continue;
      addDiagrams(cs.diagrams, rel(f));
      const o = guard(rel(f), cs.id, () => { const x = { ...cs, _file: rel(f) }; delete x.diagrams; x.body = B(cs.body); return x; });
      if (o) cheatsheets.push(o);
    }
  }
  const commands = [];
  for (const f of listYaml(C('reference')).filter((f) => /commands/.test(path.basename(f)))) {
    const d = readYaml1(f);
    (Array.isArray(d) ? d : (d && d.commands) || []).forEach((x) => {
      bank('commands', x, rel(f));
      const o = isObj(x) ? guard(rel(f), x.id, () => ({ ...x, note: I(x.note), _file: rel(f) })) : null;
      if (o) commands.push(o);
    });
  }
  let calibration = {};
  const calFile = C('reference', 'calibration.yaml');
  if (exists(calFile)) {
    const d = readYaml1(calFile) || {};
    bank('calibration', d, rel(calFile));
    if (isObj(d)) {
      addDiagrams(d.diagrams, rel(calFile));
      calibration = guard(rel(calFile), 'calibration', () => ({ ...d, prompt: B(d.prompt), intro: B(d.intro), notes: B(d.notes),
        answers: d.answers ? { sde1: B(d.answers.sde1), sde2: B(d.answers.sde2), senior: B(d.answers.senior) } : {} })) || {};
      delete calibration.diagrams;
    }
  }
  const glossaryOut = mapItems('glossary', glossary, (g) => ({ ...g, def: I(g.def) })).sort((a, b) => String(a.term).localeCompare(String(b.term), 'en'));

  // ---- files offered for download (labs, machine-coding folders, examples shown on pages) ----
  const files = {};
  const addFile = (p) => { try { files[p] = readText(p); } catch { /* missing files are reported by the validator */ } };
  for (const lab of Object.values(labs)) {
    for (const p of lab.fileList || []) addFile(p);
    // The model solution (small text files under dir/solution/): its own "Model solution (.zip)" download on the
    // lab page; fileList (the lab files zip) never includes it.
    for (const p of labSolutionFiles(lab, root)) addFile(p);
  }
  for (const l of Object.values(lessons)) if (l.kind === 'mc' && l.mc && typeof l.mc.dir === 'string') for (const p of walkFiles(l.mc.dir, { root })) addFile(p);
  for (const pr of projects) if (typeof pr.dir === 'string') for (const p of walkFiles(pr.dir, { root })) addFile(p);

  // ---- sessions, orders, phases ----
  const sessions = (course.sessions || []).map((s) => ({ ...s }));
  const phases = (course.phases || []).map((p) => ({ ...p }));

  // ---- search index ----
  const search = [];
  const add = (t, k, r, s, w) => search.push({ t: textOf(t), k, r, s: textOf(s).slice(0, 160), w: w ? textOf(w).slice(0, 400) : undefined });
  for (const m of modules) add(`${m.num}. ${m.title}`, 'Module', `#/learn/${m.id}`, m.intro);
  for (const l of Object.values(lessons)) {
    const kindLabel = l.kind === 'walkthrough' ? 'Walkthrough' : l.kind === 'mc' ? 'Machine coding' : 'Lesson';
    add(`${l.num} ${l.title}`, kindLabel, `#/learn/${l.module}/${l.id}`, l.simple, [l.recall && l.recall.line, (Array.isArray(l.topics) ? l.topics : []).join(' ')].join(' '));
  }
  for (const lab of Object.values(labs)) add(lab.title, 'Lab', `#/lab/${lab.id}`, lab.goal);
  for (const q of bankQuestions) add(q.q, 'Interview question', `#/interview/q/${q.id}`, q.answer, q.category);
  for (const g of glossaryOut) add(g.term, 'Glossary', `#/glossary/${g.id}`, g.def, (Array.isArray(g.aliases) ? g.aliases : []).join(' '));
  for (const c of cheatsheets) add(c.title, 'Cheat sheet', `#/reference/${c.id}`, c.body);
  for (const c of commands) add(c.title, 'Command', `#/commands#${c.id}`, c.cmd, c.group);
  for (const p of prompts) add(p.title, 'Design prompt', `#/interview/prompts/${p.id}`, p.prompt, (Array.isArray(p.tags) ? p.tags : []).join(' '));
  for (const d of drills) add(d.title, 'Drill', `#/practice/drills/${d.id}`, d.symptom);
  for (const p of projects) add(`${String(p.id).toUpperCase()} ${p.title}`, 'Project', `#/projects/${p.id}`, p.problem);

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
  return { course: strip(COURSE), courseWithFiles: COURSE, raw, issues, refs: md.refs, facts, presets, diagrams, root };
}

/**
 * Files a lab offers for download: the `files` subset when given (paths relative to the project root or to
 * the lab folder; folders are expanded), otherwise everything under `dir` except solution/ (AUTHORING §10).
 */
export function labFiles(lab, root = ROOT) {
  const dirRel = lab && typeof lab.dir === 'string' ? path.posix.normalize(posix(lab.dir)).replace(/\/+$/, '') : null;
  if (Array.isArray(lab && lab.files) && lab.files.length) {
    const out = new Set();
    for (const p of lab.files) {
      if (typeof p !== 'string') continue;
      for (const cand of [path.posix.normalize(posix(p)), dirRel ? path.posix.join(dirRel, posix(p)) : null]) {
        if (!cand || cand.startsWith('..')) continue;
        const abs = path.join(root, cand);
        if (!exists(abs)) continue;
        if (fs.statSync(abs).isDirectory()) walkFiles(cand, { root }).forEach((f) => out.add(f));
        else out.add(cand);
        break;
      }
    }
    return [...out].sort();
  }
  return dirRel ? walkFiles(dirRel, { root, include: (r) => !r.startsWith(`${dirRel}/solution/`) }) : [];
}

/** The model solution a lab offers as a separate download: the text files under `dir/solution/` (build output and
    binaries are skipped, as everywhere). */
export function labSolutionFiles(lab, root = ROOT) {
  const dirRel = lab && typeof lab.dir === 'string' ? path.posix.normalize(posix(lab.dir)).replace(/\/+$/, '') : null;
  if (!dirRel || dirRel.startsWith('..')) return [];
  return walkFiles(`${dirRel}/solution`, { root });
}
