// Loads the universal scripts in <root>/src/shared/**/*.js (diagram renderer, estimator, models) into an
// isolated vm context, in the same order as the build concatenates them, so Node tools can call
// SDDiagram and SDEstimator exactly as the page does. Each content root gets its own context (tests point
// the validator at a fixture with its own scripts). Values cross the boundary as JSON.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const relTo = (root, p) => path.relative(root, p).split(path.sep).join('/');

/** src/shared/**\/*.js under root, in build order (names sorted at each level, folders recursed in place). */
export function sharedFiles(root) {
  const abs = path.join(root, 'src', 'shared');
  const out = [];
  if (!fs.existsSync(abs)) return out;
  (function rec(d) {
    for (const ent of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) rec(p);
      else if (ent.name.endsWith('.js')) out.push(p);
    }
  })(abs);
  return out;
}

const cache = new Map();

/**
 * Returns { files, hash, errors: [{ file, msg }], has(name), call(path, ...args), get(path) } for the root.
 * `call('SDDiagram.render', spec, { width: 960 })` runs inside the context with a time limit and returns
 * the JSON round trip of the result; it throws an Error with the script's message when the call throws.
 */
export function loadShared(root, { timeout = 10000 } = {}) {
  root = path.resolve(root);
  const files = sharedFiles(root);
  const texts = files.map((f) => fs.readFileSync(f, 'utf8'));
  const hash = crypto.createHash('sha256').update(files.map((f, i) => relTo(root, f) + '\0' + texts[i]).join('\0')).digest('hex').slice(0, 16);
  const key = root;
  const hit = cache.get(key);
  if (hit && hit.hash === hash) return hit;

  const quiet = { log() {}, info() {}, debug() {}, warn() {}, error() {}, trace() {} };
  const sandbox = { console: quiet, TextEncoder, TextDecoder, URL, queueMicrotask, structuredClone, setTimeout, clearTimeout };
  const context = vm.createContext(sandbox, { name: `shared:${relTo(process.cwd(), root) || '.'}` });
  const errors = [];
  files.forEach((f, i) => {
    try { vm.runInContext(texts[i], context, { filename: f, timeout }); }
    catch (e) { errors.push({ file: relTo(root, f), msg: `${e && e.name ? e.name + ': ' : ''}${e && e.message ? e.message : e}` }); }
  });
  const run = (code) => vm.runInContext(code, context, { timeout });
  const has = (name) => {
    try { return run(`(function(){ try { return typeof (${name}) !== 'undefined' && (${name}) !== null; } catch (e) { return false; } })()`) === true; }
    catch { return false; }
  };
  const get = (p) => {
    const s = run(`(function(){ try { return JSON.stringify(${p}); } catch (e) { return undefined; } })()`);
    return s === undefined ? undefined : JSON.parse(s);
  };
  const call = (fn, ...args) => {
    context.__sdArgs = JSON.stringify(args);
    let res;
    try {
      res = run(`(function(){
        var __a = JSON.parse(__sdArgs), __f = ${fn}, __this = ${fn.includes('.') ? fn.slice(0, fn.lastIndexOf('.')) : 'undefined'};
        try { var __r = __f.apply(__this, __a); return { ok: true, v: JSON.stringify(__r === undefined ? null : __r) }; }
        catch (e) { return { ok: false, m: (e && e.message) ? String(e.message) : String(e) }; }
      })()`);
    } catch (e) {
      throw new Error(e && /timed out/i.test(e.message || '') ? `${fn} did not finish within ${timeout} ms` : (e && e.message) || String(e));
    } finally { delete context.__sdArgs; }
    if (!res.ok) throw new Error(res.m);
    return JSON.parse(res.v);
  };
  const out = { root, files: files.map((f) => relTo(root, f)), hash, errors, has, get, call, context };
  cache.set(key, out);
  return out;
}
