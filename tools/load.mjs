// Loads the data and the DOM-free modules into a sandbox so Node tools can test them.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export function listSources(dir) {
  return fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.js')).sort().map((f) => path.join(dir, f));
}
export function dataFiles() { return listSources('src/data'); }
export function appFiles() { return listSources('src/app'); }
export function loadTAFB({ withApp = ['00-util.js', '01-store.js', '10-engine.js', '11-search.js'] } = {}) {
  const ctx = { TAFB: {}, console, window: { localStorage: null } };
  vm.createContext(ctx);
  for (const f of dataFiles()) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  for (const f of withApp) vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/app', f), 'utf8'), ctx, { filename: f });
  return ctx.TAFB;
}
