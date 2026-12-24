#!/usr/bin/env node
// check-drills.mjs · reruns and checks the drills bank (src/content/drills.js) against JDK 21.
//   node practice/banks/drills/check-drills.mjs            all checks, Java included
//   node practice/banks/drills/check-drills.mjs --no-java  shapes and text only
// Shapes: ids, modules, pattern and defect ids, counts (120+ cards, 4+ per module M5–M27, every defect
// category with a tracing drill and a find-the-bug item). Java: every tracing program is run with
// java --source 21 in its own folder and its output must equal "output"; every find-the-bug program
// is run and its code block, @bug line, @fix lines and input/expected/observed lines must equal the
// item. JDK 21 is found through JAVA21_HOME or the mise install folder, else "java" on the PATH.
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
const NO_JAVA = process.argv.includes("--no-java");
const errors = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const load = async rel => (await import(pathToFileURL(path.join(ROOT, rel)).href + "?t=" + Date.now()));
const drills = (await load("src/content/drills.js")).default;
const outline = await load("src/content/outline.js");
const taxonomy = await load("src/content/taxonomy.js");
const patternIds = new Set(outline.patterns.map(p => p.id));
const moduleIds = new Set(outline.modules.map(m => m.id));
const defectIds = taxonomy.defects.map(d => d.id);

// ---------------------------------------------------------------- text (the rules of tools/validate.mjs)
const US = /\b(optimiz\w*|behavior\w*|analyz\w*|favor\w*|labeled|labeling|modeling|modeled|traveled|traveling|centered|catalog|colors?|colored|coloring|neighbor\w*|recognize\w*|realize\w*|minimize\w*|maximize\w*|initialize\w*|memoiz\w*|serializ\w*|normaliz\w*|summariz\w*|prioritiz\w*|organiz\w*|visualiz\w*|categoriz\w*|utiliz\w*|emphasiz\w*|generaliz\w*|finaliz\w*)\b/i;
const AVOID = /\b(delve|delves|delving|leverage[sd]?|leveraging|robust|landscape|pivotal|foster(?:s|ing)?|tapestry|seamless(?:ly)?|game-changer|in today's|it's worth noting|serves as|stands as|obviously)\b/i;
const PLACEHOLDER = /\b(TODO|TBD|FIXME|lorem ipsum|coming soon|XXX)\b/i;
const TAG = /<(\/?)([a-z]+)\b[^>]*>/g;
const ALLOWED = new Set(["p", "b", "i", "code", "ul", "ol", "li", "pre", "table", "tr", "td", "th", "sup", "sub", "details", "summary"]);
function checkText(where, s, html) {
  if (typeof s !== "string" || !s.trim()) return err(where, "missing text");
  const prose = s.replace(/<code>[\s\S]*?<\/code>/g, " ").replace(/`[^`]*`/g, " ").replace(/<[^>]+>/g, " ");
  const us = prose.match(US); if (us) err(where, `American spelling "${us[0]}"`);
  const av = prose.match(AVOID); if (av) err(where, `word to avoid "${av[0]}"`);
  if (PLACEHOLDER.test(s)) err(where, "placeholder text");
  if (/—/.test(s)) err(where, "em dash");
  if (/<script|javascript:|on\w+=/i.test(s)) err(where, "script or event handler");
  if (html) {
    for (const m of s.matchAll(TAG)) if (!ALLOWED.has(m[2])) err(where, `tag <${m[2]}> not allowed`);
    if (/<(?![a-z/])/i.test(s.replace(TAG, ""))) err(where, "unescaped < (write &lt;)");
    if (!/^<p>/.test(s)) err(where, "HTML should start with <p>");
  }
}

// ---------------------------------------------------------------- shapes
const ids = new Set();
const uniq = (where, id) => { if (!id || ids.has(id)) err(where, "needs a unique id"); ids.add(id); };
const cards = drills.patternCards || [], tracing = drills.tracing || [], findBug = drills.findBug || [];
const perModule = {};
for (const c of cards) {
  const w = `card ${c.id}`;
  uniq(w, c.id);
  if (!/^pc\d{3}$/.test(c.id || "")) err(w, "id must be pc + three digits");
  if (!moduleIds.has(c.module)) err(w, `unknown module ${c.module}`);
  const n = +String(c.module).slice(1);
  if (!(n >= 5 && n <= 27)) err(w, "cards belong to M5–M27");
  perModule[c.module] = (perModule[c.module] || 0) + 1;
  if (!patternIds.has(c.pattern)) err(w, `unknown pattern ${c.pattern}`);
  if (!Array.isArray(c.alternatives)) err(w, "alternatives must be an array");
  else for (const a of c.alternatives) { if (!patternIds.has(a)) err(w, `unknown alternative ${a}`); if (a === c.pattern) err(w, "alternative repeats the pattern"); }
  // one plain O(...) term: the inline drill of session.js compares the text inside O( ) as typed
  if (typeof c.complexity !== "string" || !/^O\(.*\)$/.test(c.complexity) || /[²³⁴ⁿ`]/.test(c.complexity)) err(w, "complexity must be one O(...) with ^ for powers and nothing after it");
  if (/`/.test(c.statement + c.constraints + c.cue)) err(w, "no backticks: the inline drill shows card text as plain text");
  for (const k of ["statement", "constraints", "cue"]) checkText(`${w}.${k}`, c[k], false);
}
if (cards.length < 120) err("patternCards", `${cards.length} cards (at least 120)`);
for (const m of outline.modules.filter(m => m.num >= 5 && m.num <= 27)) if ((perModule[m.id] || 0) < 4) err("patternCards", `${m.id} has ${perModule[m.id] || 0} cards (at least 4)`);
for (const t of tracing) {
  const w = `tracing ${t.id}`;
  uniq(w, t.id);
  if (!defectIds.includes(t.defect)) err(w, `unknown defect ${t.defect}`);
  if (!moduleIds.has(t.module)) err(w, `unknown module ${t.module}`);
  if (!t.file || !fs.existsSync(path.join(ROOT, t.file))) err(w, `missing file ${t.file}`);
  checkText(`${w}.title`, t.title, false);
  checkText(`${w}.question`, t.question, true);
  checkText(`${w}.explain`, t.explain, true);
  if (typeof t.output !== "string" || !t.output.trim()) err(w, "missing output");
}
for (const f of findBug) {
  const w = `findBug ${f.id}`;
  uniq(w, f.id);
  if (!defectIds.includes(f.defect)) err(w, `unknown defect ${f.defect}`);
  if (!moduleIds.has(f.module)) err(w, `unknown module ${f.module}`);
  if (!f.file || !fs.existsSync(path.join(ROOT, f.file))) err(w, `missing file ${f.file}`);
  checkText(`${w}.title`, f.title, false);
  checkText(`${w}.explain`, f.explain, true);
  const lines = String(f.code || "").split("\n");
  if (!(f.bugLine >= 1 && f.bugLine <= lines.length) || !lines[f.bugLine - 1].trim()) err(w, `bugLine ${f.bugLine} is not a code line`);
  for (const k of ["input", "expected", "observed", "fix"]) if (typeof f[k] !== "string" || !f[k].trim()) err(w, `missing ${k}`);
  if (f.expected === f.observed) err(w, "expected equals observed");
}
for (const d of defectIds) {
  if (!tracing.some(t => t.defect === d)) err("tracing", `no tracing drill for defect ${d}`);
  if (!findBug.some(f => f.defect === d)) err("findBug", `no find-the-bug item for defect ${d}`);
}

// ---------------------------------------------------------------- Java
function findJava() {
  const dirs = [];
  if (process.env.JAVA21_HOME) dirs.push(path.join(process.env.JAVA21_HOME, "bin"));
  const base = "/root/.local/share/mise/installs/java";
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base).sort()) if (/^(corretto-)?21\.\d/.test(d)) dirs.push(path.join(base, d, "bin"));
  for (const d of dirs) if (fs.existsSync(path.join(d, "java"))) return path.join(d, "java");
  return "java";
}
const run = (java, rel) => new Promise(res => {
  const abs = path.join(ROOT, rel);
  const c = spawn(java, ["--source", "21", path.basename(abs)], { cwd: path.dirname(abs) });
  let out = "", errText = "";
  const timer = setTimeout(() => c.kill("SIGKILL"), 60000);
  c.stdout.on("data", d => (out += d)); c.stderr.on("data", d => (errText += d));
  c.on("close", code => { clearTimeout(timer); res({ code, out: out.replace(/\r\n/g, "\n"), err: errText }); });
  c.stdin.end("");
});
const norm = s => String(s).replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n+$/, "");
/** The learner-facing parts of a find-the-bug program (see the header of each Fb*.java). */
function extract(rel) {
  const lines = fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n").split("\n");
  const s = lines.findIndex(l => /\/\/ @code-start\s*$/.test(l)), e = lines.findIndex(l => /\/\/ @code-end\s*$/.test(l));
  if (s < 0 || e <= s) return null;
  const block = lines.slice(s + 1, e);
  const indent = Math.min(...block.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
  const bugLines = [];
  const code = block.map((l, i) => { if (/\/\/ @bug\s*$/.test(l)) bugLines.push(i + 1); return l.slice(indent).replace(/\s*\/\/ @bug\s*$/, ""); }).join("\n");
  const fixed = lines.slice(lines.findIndex(l => /static class Fixed\b/.test(l))).filter(l => /\/\/ @fix\s*$/.test(l)).map(l => l.replace(/\s*\/\/ @fix\s*$/, ""));
  const fi = Math.min(...fixed.map(l => l.match(/^ */)[0].length));
  return { code, bugLines, fix: fixed.map(l => l.slice(fi)).join("\n") };
}
let ran = 0;
if (!NO_JAVA) {
  const java = findJava();
  const version = (spawnSync(java, ["-version"], { encoding: "utf8" }).stderr || "").split("\n")[0];
  if (!/version "21\./.test(version)) err("java", `expected JDK 21, found: ${version || "no java"}`);
  const jobs = [...tracing.map(t => ({ kind: "trace", item: t })), ...findBug.map(f => ({ kind: "bug", item: f }))].filter(j => j.item.file && fs.existsSync(path.join(ROOT, j.item.file)));
  const queue = jobs.slice();
  async function worker() {
    while (queue.length) {
      const { kind, item } = queue.shift();
      const r = await run(java, item.file);
      ran++;
      const w = `${kind === "trace" ? "tracing" : "findBug"} ${item.id}`;
      if (r.code !== 0 || r.err.trim()) { err(w, `exit ${r.code} ${r.err.slice(0, 300)}`); continue; }
      if (kind === "trace") { if (norm(r.out) !== norm(item.output)) err(w, `output differs\n--- drills.js ---\n${item.output}\n--- JDK 21 ---\n${r.out}`); continue; }
      const x = extract(item.file);
      if (!x) { err(w, "no @code-start / @code-end block"); continue; }
      if (x.code !== item.code) err(w, "code differs from the @code block of " + item.file);
      if (x.bugLines.length !== 1 || x.bugLines[0] !== item.bugLine) err(w, `bugLine ${item.bugLine}, but @bug is on line ${x.bugLines.join(", ")}`);
      if (x.fix !== item.fix) err(w, `fix differs from the @fix lines:\n${x.fix}`);
      for (const k of ["input", "expected", "observed"]) {
        const line = r.out.split("\n").find(l => l.startsWith(k + ": "));
        if (line == null || line.slice(k.length + 2) !== item[k]) err(w, `${k} differs: run gives "${line == null ? "(none)" : line.slice(k.length + 2)}"`);
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
}

if (errors.length) console.log(`Errors (${errors.length}):\n` + errors.map(e => "  - " + e).join("\n"));
console.log(`check-drills: ${cards.length} cards, ${tracing.length} tracing drills, ${findBug.length} find-the-bug items${NO_JAVA ? "" : `, ${ran} programs run with JDK 21`} · ${errors.length} errors`);
process.exit(errors.length ? 1 : 0);
