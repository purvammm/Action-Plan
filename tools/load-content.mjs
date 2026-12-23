// Loads src/content/*.js into one VM context, exactly as the browser would run them
// (filename order), then attaches generated example outputs. Returns the COURSE object.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CONTENT_DIR = path.join(ROOT, 'src', 'content');
export const OUTPUTS_DIR = path.join(CONTENT_DIR, 'generated', 'outputs');

export function contentFiles() {
  return fs.readdirSync(CONTENT_DIR)
    .filter((f) => f.endsWith('.js'))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .map((f) => path.join(CONTENT_DIR, f));
}

export function outputFiles() {
  if (!fs.existsSync(OUTPUTS_DIR)) return [];
  return fs.readdirSync(OUTPUTS_DIR).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(OUTPUTS_DIR, f));
}

export function loadOutputs() {
  const all = {};
  for (const f of outputFiles()) {
    const data = JSON.parse(fs.readFileSync(f, 'utf8'));
    for (const [k, v] of Object.entries(data.outputs || data)) {
      if (k === 'tools' || k === 'ranAt') continue;
      all[k] = Object.assign({ tools: data.tools, ranAt: data.ranAt }, v);
    }
  }
  return all;
}

// A file that fails to load (syntax error, or a throw) is skipped and reported in
// COURSE._loadErrors, so one agent's half-written file does not block everyone else.
// Pass { strict: true } to throw instead (the final build does).
export function loadContent({ withOutputs = true, strict = false } = {}) {
  const context = vm.createContext({ console });
  const files = contentFiles();
  const loadErrors = [];
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8');
    const where = path.relative(ROOT, file);
    try {
      // Every file except the registry runs inside a block, as in the browser build (try { … }),
      // so top-level const/let in two files never collide.
      vm.runInContext(where.endsWith('00-registry.js') ? code : `{${code}\n}`, context, { filename: where });
    } catch (err) {
      const msg = `Content file failed to load: ${where}\n${String(err.stack || err.message).split('\n').slice(0, 6).join('\n')}`;
      if (strict || where.endsWith('00-registry.js')) { const e = new Error(msg); e.file = where; throw e; }
      loadErrors.push({ file: where, message: msg });
    }
  }
  const COURSE = context.COURSE;
  if (!COURSE) throw new Error('src/content/00-registry.js did not define COURSE');
  COURSE._loadErrors = loadErrors;
  if (withOutputs) COURSE.addOutputs(loadOutputs());
  return COURSE;
}

// Walks any value and calls fn(obj, pathArray) for every plain object.
export function walk(value, fn, trail = []) {
  if (Array.isArray(value)) {
    value.forEach((v, i) => walk(v, fn, trail.concat(i)));
  } else if (value && typeof value === 'object') {
    fn(value, trail);
    for (const [k, v] of Object.entries(value)) walk(v, fn, trail.concat(k));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const C = loadContent();
  console.log(`modules=${C.modules.length} lessons=${C.modules.reduce((n, m) => n + (m.lessons || []).length, 0)} interview=${C.interview.length} saa=${C.saa.length} glossary=${C.glossary.length} outputs=${Object.keys(C.outputs).length}`);
}
