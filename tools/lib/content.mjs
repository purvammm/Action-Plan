// Loads module content: src/content/modules/<mid>/module.js (module-level fields) plus one file
// per lesson, <lessonId>.js, so that several authors can work on one module at the same time.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "./problems.mjs";

export const MODULES_DIR = path.join(ROOT, "src/content/modules");
const fresh = file => import(pathToFileURL(file).href + "?t=" + fs.statSync(file).mtimeMs);

export async function loadModule(mid) {
  const dir = path.join(MODULES_DIR, mid);
  if (!fs.existsSync(dir)) return null;
  const modFile = path.join(dir, "module.js");
  const m = fs.existsSync(modFile) ? Object.assign({}, (await fresh(modFile)).default) : { id: mid };
  m.lessons = {};
  for (const f of fs.readdirSync(dir).sort()) {
    const mm = f.match(/^(m\d\d-l\d+)\.js$/);
    if (!mm) continue;
    const l = (await fresh(path.join(dir, f))).default;
    if (l.id !== mm[1]) throw new Error(`${mid}/${f}: default export must have id "${mm[1]}"`);
    m.lessons[l.id] = l;
  }
  return m;
}
