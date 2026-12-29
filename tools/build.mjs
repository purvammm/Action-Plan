#!/usr/bin/env node
// Builds spring-boot-microservices-course.html from src/.
//
//   node tools/build.mjs            validate everything, then write the HTML
//   node tools/build.mjs --check    validate only (fails on any error)
//   node tools/build.mjs --partial  validate only what exists (for authors)
//   node tools/build.mjs --only m06 validate one module file (+ its labs file)
//   node tools/build.mjs --dev      write the HTML from whatever exists (errors reported, not fatal)
//   node tools/build.mjs --dev --out /path/x.html   write somewhere else (plus x.html.json)
//
// Content lives in src/content as ES modules exporting plain data. Block
// Markdown fields are rendered to HTML here; short inline strings (titles,
// options, card faces) keep their light Markdown and the app renders them.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { md } from './lib/md.mjs';
import { renderDiagram } from './lib/diagram.mjs';
import * as S from './lib/schema.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const CHECK = args.includes('--check');
// --dev: build the HTML from whatever content exists, reporting errors without failing.
const DEV = args.includes('--dev');
const PARTIAL = args.includes('--partial') || args.includes('--only') || DEV;
const ONLY = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const QUIET = args.includes('--quiet');
// --out <file>: write the HTML (and <file>.json, the pretty-printed data) somewhere else,
// so several people can build at once without overwriting the committed file.
const OUT_ARG = args.includes('--out') ? path.resolve(args[args.indexOf('--out') + 1]) : null;
const OUT = OUT_ARG || path.join(ROOT, 'spring-boot-microservices-course.html');

const rep = new S.Report();
const ctx = { ids: new Set(), qids: new Set(), diagramIds: new Set(), examples: [] };

async function load(rel, { optional = false } = {}) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) {
    if (!optional && !PARTIAL) rep.err(rel, 'file missing');
    return null;
  }
  try {
    const mod = await import(pathToFileURL(p).href + `?t=${Date.now()}`);
    return mod.default;
  } catch (e) {
    rep.err(rel, `cannot load: ${e.stack || e.message}`);
    return null;
  }
}

function listDir(rel, re) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) return [];
  return fs
    .readdirSync(p)
    .filter((f) => re.test(f))
    .sort()
    .map((f) => path.join(rel, f));
}

// ---------- render helpers ----------
const B = (s, opts) => (s == null ? s : md(s, {}, opts)); // block markdown -> HTML

function renderQuestion(q) {
  const o = { ...q };
  o.prompt = B(q.prompt);
  if (q.why) o.why = B(q.why);
  if (q.answer && (q.type === 'short' || q.type === 'command')) o.answerHtml = B(q.answer);
  if (q.fix) o.fix = B(q.fix);
  if (q.model) o.model = B(q.model);
  if (q.options) o.options = q.options.map((op) => ({ ...op, why: B(op.why) }));
  return o;
}

function resolveExample(id, where) {
  const dir = path.join(ROOT, 'examples', id);
  const metaPath = path.join(dir, 'example.json');
  if (!fs.existsSync(metaPath)) {
    rep.err(where, `example ${id}: examples/${id}/example.json missing`);
    return null;
  }
  let meta;
  try {
    meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch (e) {
    rep.err(where, `example ${id}: bad example.json: ${e.message}`);
    return null;
  }
  if (meta.id !== id) rep.err(where, `example ${id}: example.json id is ${meta.id}`);
  const files = [];
  for (const f of meta.show || []) {
    const fp = path.join(dir, f.file);
    if (!fs.existsSync(fp)) {
      rep.err(where, `example ${id}: shown file ${f.file} missing`);
      continue;
    }
    const code = fs.readFileSync(fp, 'utf8').replace(/\s+$/, '');
    if (!f.legacy) S.checkCodeBlocks(rep, `${where} (${f.file})`, [{ code }]);
    files.push({ name: f.label || f.file, lang: f.lang || langOf(f.file), code, hl: f.hl || '' });
  }
  if (!files.length) rep.err(where, `example ${id}: "show" lists no files`);
  const outPath = path.join(dir, meta.output || 'output.txt');
  let output = null;
  if (!fs.existsSync(outPath)) rep.err(where, `example ${id}: recorded output ${meta.output || 'output.txt'} missing (run tools/run-examples.mjs --update ${id})`);
  else output = fs.readFileSync(outPath, 'utf8').replace(/\s+$/, '');
  if (output && output.split('\n').length > 80) rep.warn(where, `example ${id}: output has ${output.split('\n').length} lines; filter it to what matters`);
  if (!meta.recordedAt) rep.err(where, `example ${id}: recordedAt missing (the runner writes it)`);
  return {
    id,
    files,
    cmd: meta.displayCmd || meta.cmd,
    output,
    outputLang: meta.outputLang || 'terminal',
    recordedAt: meta.recordedAt,
    env: meta.env || '',
    services: meta.services || [],
  };
}

function langOf(f) {
  const ext = path.extname(f).slice(1);
  return { java: 'java', kt: 'kotlin', kts: 'kotlin', xml: 'xml', yaml: 'yaml', yml: 'yaml', properties: 'properties', sql: 'sql', sh: 'bash', ps1: 'powershell', json: 'json', js: 'javascript', toml: 'toml', http: 'http', txt: 'text', md: 'markdown', gradle: 'groovy', dockerfile: 'dockerfile' }[ext] || (f === 'Dockerfile' ? 'dockerfile' : 'text');
}

function renderLesson(l, modId) {
  const diagrams = {};
  for (const d of l.diagrams || []) {
    try {
      diagrams[d.id] = renderDiagram(d);
    } catch (e) {
      rep.err(`${modId}/${l.id}`, e.message);
    }
  }
  let how = B(l.how) || '';
  how = how.replace(/<!--diagram:([\w-]+)-->/g, (_, id) => diagrams[id] || '');
  // diagrams not slotted into "how" are appended after it
  const slotted = new Set([...(l.how || '').matchAll(/\{\{diagram:([\w-]+)\}\}/g)].map((m) => m[1]));
  const extra = (l.diagrams || []).filter((d) => !slotted.has(d.id)).map((d) => diagrams[d.id] || '').join('');
  const tabs = (l.example?.tabs || []).map((t, i) => {
    if (t.example) {
      const ex = resolveExample(t.example, `${modId}/${l.id}.example.tabs[${i}]`);
      return { label: t.label, legacy: !!t.legacy, ...(ex || {}) };
    }
    return {
      label: t.label,
      illustrative: true,
      legacy: !!t.legacy,
      why: t.why,
      files: [{ name: t.code?.title || t.code?.lang || 'code', lang: t.code?.lang || 'text', code: (t.code?.code || '').replace(/\s+$/, '') }],
      cmd: t.cmd || null,
      output: t.output || null,
    };
  });
  return {
    id: l.id,
    num: l.num,
    title: l.title,
    minutes: l.minutes,
    label: l.label,
    prereqs: l.prereqs || [],
    widget: l.widget || null,
    simple: B(l.simple),
    analogy: { text: B(l.analogy?.text), limit: B(l.analogy?.limit) },
    how: how + extra,
    example: { intro: B(l.example?.intro), tabs, after: B(l.example?.after) },
    tryIt: (l.tryIt || []).map(renderQuestion),
    mistakes: (l.mistakes || []).map((m) => ({ mistake: B(m.mistake), fix: B(m.fix) })),
    production: B(l.production),
    deeper: B(l.deeper),
    interview: { answer: B(l.interview?.answer), followUps: (l.interview?.followUps || []).map((f) => ({ q: f.q, a: B(f.a) })) },
    recall: { line: l.recall?.line, cards: (l.recall?.cards || []).map((c, i) => ({ id: `${l.id}-c${i + 1}`, front: c.front, back: c.back })) },
    quick: (l.quick || []).map(renderQuestion),
    refs: l.refs || [],
  };
}

function renderLab(lab) {
  const files = collectLabFiles(lab.dir);
  return {
    ...lab,
    goal: B(lab.goal),
    setup: B(lab.setup),
    steps: (lab.steps || []).map((s) => ({ title: s.title, body: B(s.body) })),
    expected: B(lab.expected),
    verify: B(lab.verify),
    failures: (lab.failures || []).map((f) => ({ symptom: f.symptom, fix: B(f.fix) })),
    cleanup: B(lab.cleanup),
    reflection: B(lab.reflection),
    done: B(lab.done),
    files,
  };
}

// Lab starter files are embedded so the page can offer them as downloads.
const BINARY_OK = new Set(['.jar']);
function collectLabFiles(dir) {
  if (!dir) return [];
  const base = path.join(ROOT, dir);
  if (!fs.existsSync(base)) return [];
  const out = [];
  const keep = (rel) => !/(^|\/)(target|build|\.gradle|node_modules|\.idea|out|bin)(\/|$)/.test(rel) && !rel.startsWith('solution/') && !/\.DS_Store$/.test(rel);
  const walk = (d, rel = '') => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (!keep(r)) continue;
      const full = path.join(d, e.name);
      if (e.isDirectory()) walk(full, r);
      else {
        const ext = path.extname(e.name);
        const buf = fs.readFileSync(full);
        if (buf.length > 400_000) {
          rep.warn(dir, `skipping large file ${r} (${buf.length} bytes)`);
          continue;
        }
        const isText = !buf.includes(0);
        if (!isText && !BINARY_OK.has(ext)) continue;
        const mode = (fs.statSync(full).mode & 0o111) !== 0 ? 0o755 : 0o644;
        out.push(isText ? { p: r, t: buf.toString('utf8'), x: mode === 0o755 ? 1 : 0 } : { p: r, b: buf.toString('base64') });
      }
    }
  };
  walk(base);
  return out;
}

function renderModule(m, labsFile) {
  const labs = (labsFile?.labs || []).map(renderLab);
  const practical = labsFile?.practical || null;
  const closing = m.closing
    ? {
        ...m.closing,
        steps: m.closing.steps.map((s) => ({ ...s, body: B(s.body) })),
        spoken: m.closing.spoken ? { ...m.closing.spoken, model: B(m.closing.spoken.model) } : null,
        practical: practical
          ? { ...practical, brief: B(practical.brief), model: B(practical.model), steps: (practical.steps || []).map((s) => ({ title: s.title, body: B(s.body) })), files: collectLabFiles(practical.dir) }
          : null,
      }
    : null;
  return {
    id: m.id,
    num: m.num,
    title: m.title,
    phase: m.phase,
    intro: B(m.intro),
    objectives: m.objectives,
    lessons: (m.lessons || []).map((l) => renderLesson(l, m.id)),
    labs,
    closing,
    quiz: (m.quiz || []).map(renderQuestion),
    summary: B(m.summary),
    cheatsheets: (m.cheatsheets || []).map((c) => ({ ...c, intro: B(c.intro), module: m.id, sections: c.sections.map((s) => ({ title: s.title, md: B(s.md) })) })),
    refs: m.refs || [],
  };
}

// The plan: lessons in order, labs after their "after" lesson, then the closing session.
function buildSessions(modules) {
  const sessions = [];
  for (const m of modules) {
    const items = [];
    for (const l of m.lessons) {
      items.push({ type: 'lesson', ref: l.id, title: l.title, minutes: l.minutes, num: l.num });
      for (const lab of m.labs.filter((x) => x.after === l.id)) items.push({ type: 'lab', ref: lab.id, title: lab.title, minutes: lab.minutes });
    }
    for (const lab of m.labs.filter((x) => !m.lessons.some((l) => l.id === x.after))) {
      rep.err(m.id, `lab ${lab.id} has after=${lab.after}, which is not a lesson in this module`);
    }
    if (m.closing) items.push({ type: m.closing.type, ref: m.closing.id, title: m.closing.title, minutes: m.closing.minutes });
    const syl = S.SYLLABUS[m.id];
    const expected = syl[0] + syl[1] + 1;
    if (items.length !== expected && !PARTIAL) rep.err(m.id, `module has ${items.length} sessions, syllabus says ${expected}`);
    for (const it of items) sessions.push({ ...it, module: m.id, phase: m.phase, n: sessions.length + 1, id: `s${String(sessions.length + 1).padStart(3, '0')}` });
  }
  return sessions;
}

async function main() {
  const course = await load('src/content/course.mjs');
  const moduleIds = Object.keys(S.SYLLABUS).filter((id) => !ONLY || id === ONLY);
  const rawModules = [];
  const labFiles = {};
  for (const id of moduleIds) {
    const m = await load(`src/content/modules/${id}.mjs`);
    const lf = await load(`src/content/labs/${id}.mjs`);
    if (m) {
      S.checkModule(rep, m, ctx);
      rawModules.push(m);
    }
    if (lf) {
      labFiles[id] = lf;
      for (const lab of lf.labs || []) S.checkLab(rep, lab, ctx, ROOT);
      if (lf.practical) S.checkPractical(rep, lf.practical, `${id}.practical`, ROOT);
      const syl = S.SYLLABUS[id];
      if ((lf.labs || []).length !== syl[1]) rep.err(`labs/${id}`, `syllabus has ${syl[1]} labs, file has ${(lf.labs || []).length}`);
      if (syl[2] === 'checkpoint' && id !== 'm13' && !lf.practical) rep.err(`labs/${id}`, 'checkpoint module needs a practical');
    }
  }
  // interview bank
  let interview = [];
  for (const f of listDir('src/content/interview', /^q-.*\.mjs$/)) {
    const qs = await load(f);
    if (Array.isArray(qs)) interview.push(...qs);
    else if (qs) rep.err(f, 'must export an array of questions');
  }
  if (!ONLY && (interview.length || !PARTIAL)) S.checkInterview(rep, interview, ctx);
  const drills = await load('src/content/interview/drills.mjs', { optional: PARTIAL });
  const certs = await load('src/content/interview/certs.mjs', { optional: PARTIAL });
  if (certs?.practice) certs.practice.forEach((q, i) => S.checkQuestion(rep, `certs.practice[${i}]`, q, ctx.qids));
  // reference
  const glossary = (await load('src/content/reference/glossary.mjs', { optional: PARTIAL })) || [];
  if (!ONLY && (glossary.length || !PARTIAL)) S.checkGlossary(rep, glossary);
  const pages = (await load('src/content/reference/pages.mjs', { optional: PARTIAL })) || {};
  const sources = (await load('src/content/reference/sources.mjs', { optional: PARTIAL })) || null;
  if (sources) {
    S.checkSourceList(rep, 'sources.versions', sources.versions || []);
    S.checkSourceList(rep, 'sources.sources', sources.sources || []);
  }
  if (pages.migration) S.checkSourceList(rep, 'pages.migration.items', pages.migration.items || [], { needChecked: true });
  const projects = (await load('src/content/projects.mjs', { optional: PARTIAL })) || [];
  const extraSheets = (await load('src/content/reference/cheatsheets.mjs', { optional: true })) || [];

  // render
  const modules = rawModules.map((m) => renderModule(m, labFiles[m.id]));
  const sessions = buildSessions(modules);
  if (!PARTIAL && sessions.length !== 100) rep.err('plan', `the plan has ${sessions.length} sessions; the syllabus has 100`);
  const totalMin = sessions.reduce((a, s) => a + s.minutes, 0);
  if (!PARTIAL && (totalMin < 5400 || totalMin > 6600)) rep.err('plan', `total ${totalMin} minutes is outside 100 h +-10%`);

  // recordings for simulators
  const recordings = {};
  for (const f of listDir('research/recordings', /\.json$/)) {
    try {
      recordings[path.basename(f, '.json')] = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    } catch (e) {
      rep.err(f, `bad JSON: ${e.message}`);
    }
  }

  const data = {
    builtAt: new Date().toISOString(),
    course: course || {},
    modules,
    sessions,
    totals: { sessions: sessions.length, minutes: totalMin, lessons: modules.reduce((a, m) => a + m.lessons.length, 0), labs: modules.reduce((a, m) => a + m.labs.length, 0) },
    interview: interview.map((q) => ({ ...q, answer: B(q.answer), why: B(q.why), followUps: q.followUps.map((f) => ({ q: f.q, a: B(f.a) })) })),
    drills: drills ? renderDeep(drills, 'drills') : null,
    certs: certs ? { ...renderDeep({ ...certs, practice: undefined }, 'certs'), practice: (certs.practice || []).map(renderQuestion) } : null,
    glossary: glossary.map((g) => ({ ...g, def: B(g.def) })),
    cheatsheets: [...modules.flatMap((m) => m.cheatsheets), ...extraSheets.map((c) => ({ ...c, intro: B(c.intro), sections: c.sections.map((s) => ({ title: s.title, md: B(s.md) })) }))],
    pages: renderDeep(pages, 'pages'),
    sources: sources || { versions: [], sources: [] },
    projects: renderDeep(projects, 'projects'),
    recordings,
  };

  // report
  if (!QUIET || rep.errors.length) {
    for (const w of rep.warnings) console.log('warn  ' + w);
    for (const e of rep.errors) console.log('ERROR ' + e);
  }
  console.log(`\n${rep.errors.length} error(s), ${rep.warnings.length} warning(s). Modules: ${modules.length}, lessons: ${data.totals.lessons}, labs: ${data.totals.labs}, sessions: ${sessions.length}, minutes: ${totalMin}, interview questions: ${interview.length}, glossary: ${glossary.length}.`);
  if (rep.errors.length && !DEV) process.exit(1);
  if (CHECK || (PARTIAL && !DEV)) return;

  // bundle
  // src/styles.css (foundation) followed by src/styles/*.css (one file per screen area).
  const css = [path.join('src', 'styles.css'), ...listDir('src/styles', /\.css$/)]
    .map((f) => `/* ---- ${f} */\n` + fs.readFileSync(path.join(ROOT, f), 'utf8'))
    .join('\n');
  const js = [...listDir('src/app', /\.js$/), ...listDir('src/widgets', /\.js$/)].map((f) => `// ---- ${f}\n` + fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const appJs = `(function(){'use strict';\n${js}\n})();`;
  const json = JSON.stringify(data);
  const gz = zlib.gzipSync(Buffer.from(json, 'utf8'), { level: 9 });
  const dataTag = `<script type="application/octet-stream" id="course-data" data-encoding="gzip-base64">${gz.toString('base64')}</script>`;
  // The CSP hash must cover the exact text between <script> and </script>.
  const scriptText = appJs.replace(/<\/script/gi, '<\\/script');
  const hash = crypto.createHash('sha256').update(scriptText, 'utf8').digest('base64');
  const csp = [
    "default-src 'none'",
    `script-src 'sha256-${hash}'`,
    "style-src 'unsafe-inline'",
    'img-src data: blob:',
    'font-src data:',
    "connect-src 'none'",
    "media-src 'none'",
    "object-src 'none'",
    "frame-src 'none'",
    "worker-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  let html = fs.readFileSync(path.join(ROOT, 'src/template.html'), 'utf8');
  const fill = (k, v) => {
    if (!html.includes(k)) throw new Error(`template is missing ${k}`);
    html = html.split(k).join(v);
  };
  fill('{{CSP}}', csp);
  fill('/*{{CSS}}*/', css);
  fill('<!--{{DATA}}-->', dataTag);
  fill('/*{{APP}}*/', scriptText);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  const size = fs.statSync(OUT).size;
  if (OUT_ARG) fs.writeFileSync(`${OUT}.json`, JSON.stringify(data, null, 1));
  else {
    fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'dist/course-data.json'), JSON.stringify(data, null, 1));
  }
  console.log(`Wrote ${path.relative(ROOT, OUT)}: ${(size / 1024 / 1024).toFixed(2)} MB (data ${(json.length / 1024 / 1024).toFixed(2)} MB raw, ${(gz.length / 1024 / 1024).toFixed(2)} MB gzip).`);
  if (size > 8 * 1024 * 1024) {
    console.log('ERROR file exceeds 8 MB');
    process.exit(1);
  }
}

// Render block Markdown in generic objects. Each data file has its own set of
// Markdown keys (see the briefs for the shapes); everything else stays raw.
const MD_KEYS = {
  drills: new Set(['situation', 'hints', 'rootCause', 'fix', 'debrief', 'brief', 'model', 'intro', 'scale', 'desc', 'two', 'four', 'guidance', 'prompt', 'template', 'example']),
  certs: new Set(['intro', 'format', 'price', 'status', 'advice']),
  pages: new Set(['intro', 'change', 'before', 'after', 'what', 'evidence', 'md', 'body']),
  projects: new Set(['problem', 'features', 'publish', '1', '2', '3', '4']),
};
function renderDeep(v, kind) {
  const keys = MD_KEYS[kind];
  const walk = (x) => {
    if (Array.isArray(x)) return x.map(walk);
    if (x && typeof x === 'object') {
      const o = {};
      for (const [k, y] of Object.entries(x)) o[k] = typeof y === 'string' && keys.has(k) ? B(y) : walk(y);
      return o;
    }
    return x;
  };
  return walk(v);
}

main().catch((e) => {
  console.error(e.stack || e.message);
  process.exit(1);
});
