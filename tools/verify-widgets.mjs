#!/usr/bin/env node
// verify-widgets.mjs · proves that every visualiser engine mirrors its Java method exactly.
//
// For every engine registered by src/app/widgets/*.js (loaded in Node with a stub window), it
//   1. finds the mirror practice/widgets/<widget>/<engine>.java and its samples in
//      practice/widgets/samples.json (2 or more inputs per engine),
//   2. checks that the engine's code is the mirror's method: the lines between // @code-start
//      and // @code-end without the lines that end with // @step, dedented,
//   3. validates every sample (and the engine's example input) against the catalogue format,
//   4. runs the mirror with JDK 21 (java --source 21, all inputs in one run) and the engine in
//      Node, and fails unless the sequences of (subgoal, displayed line, variables) are identical,
//   5. lints the steps: an ask on every step after the first, a valid answer, an invariant,
//   6. treats every lesson trace (src/content/modules/*/<lesson>.js: trace.input and
//      trace.second.input) as one more input of its engine, so lesson inputs are checked too.
// New engines need no change here: add the engine, the mirror and the samples.
//
// Usage: node tools/verify-widgets.mjs [--only array/prefix-count,binary-search] [--verbose]
//        [--jobs 4] [--strict]   (--strict also fails when a catalogue engine is not built yet)
// Protocol: docs/WIDGETS.md §8–§9.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import vm from "node:vm";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : true) : def; };
const ONLY = opt("--only", null);
const VERBOSE = !!opt("--verbose", false);
const STRICT = !!opt("--strict", false);
const JOBS = Math.max(1, Number(opt("--jobs", Math.min(4, os.cpus().length))) || 1);
const WIDGET_JS = path.join(ROOT, "src/app/widgets");
const MIRRORS = path.join(ROOT, "practice/widgets");
const SAMPLES = path.join(MIRRORS, "samples.json");
const rel = f => path.relative(ROOT, f);

// ---------------------------------------------------------------- JDK 21 (as tools/run-java.mjs finds it)
function findJava21() {
  const env = process.env.JAVA21_HOME;
  const cands = [env && path.join(env, "bin"), "/root/.local/share/mise/installs/java/corretto-21.0.13.1.2/bin"].filter(Boolean);
  const base = "/root/.local/share/mise/installs/java";
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base)) if (/^(corretto-)?21\.\d/.test(d)) cands.push(path.join(base, d, "bin"));
  for (const c of cands) if (fs.existsSync(path.join(c, "java"))) return c;
  return null;
}
const JBIN = findJava21();
const JAVA = JBIN ? path.join(JBIN, "java") : "java";
const JAVAC = JBIN ? path.join(JBIN, "javac") : "javac";

// ---------------------------------------------------------------- the engines, loaded as the browser loads them
const catalogue = (await import(pathToFileURL(path.join(ROOT, "src/content/widgets.js")).href)).widgets;
const sandbox = { console, setTimeout, clearTimeout };
sandbox.window = sandbox;
sandbox.DSA = { C: { widgets: catalogue } };
vm.createContext(sandbox);
const jsFiles = fs.readdirSync(WIDGET_JS).filter(f => f.endsWith(".js")).sort();
for (const f of jsFiles) vm.runInContext(fs.readFileSync(path.join(WIDGET_JS, f), "utf8"), sandbox, { filename: rel(path.join(WIDGET_JS, f)) });
const Wg = sandbox.DSA.widgets;
if (!Wg || !Wg.engines) { console.error("verify-widgets: src/app/widgets/_framework.js did not define DSA.widgets"); process.exit(1); }
const canon = Wg._h.canon;

// ---------------------------------------------------------------- what exists
const catKeys = [];
for (const w of catalogue) for (const e of w.engines || []) catKeys.push(w.id + "/" + e.id);
const engineKeys = Object.keys(Wg.engines).sort();
const mirrorKeys = [];
if (fs.existsSync(MIRRORS)) for (const d of fs.readdirSync(MIRRORS, { withFileTypes: true })) {
  if (!d.isDirectory() || d.name.startsWith("_") || d.name.startsWith(".")) continue;
  // mirrors are named by engine id (lower case); a capitalised file is a helper, such as complexity/Bench.java
  for (const f of fs.readdirSync(path.join(MIRRORS, d.name))) if (f.endsWith(".java") && !/^[A-Z]/.test(f)) mirrorKeys.push(d.name + "/" + f.slice(0, -5));
}
let samples = {};
if (fs.existsSync(SAMPLES)) {
  try { samples = JSON.parse(fs.readFileSync(SAMPLES, "utf8")); }
  catch (e) { console.error(`verify-widgets: ${rel(SAMPLES)} is not valid JSON: ${e.message}`); process.exit(1); }
}
// lesson traces: each input becomes one more verified input of its engine
const lessonInputs = {}, lessonWaiting = [];
{
  const { loadModule, MODULES_DIR } = await import(pathToFileURL(path.join(ROOT, "tools/lib/content.mjs")).href);
  const mids = fs.existsSync(MODULES_DIR) ? fs.readdirSync(MODULES_DIR).filter(d => /^m\d\d$/.test(d)).sort() : [];
  for (const mid of mids) {
    let mod = null;
    try { mod = await loadModule(mid); } catch (e) { console.error(`verify-widgets: cannot load module ${mid}: ${e.message}`); continue; }
    for (const [lid, l] of Object.entries((mod && mod.lessons) || {})) {
      const t = l && l.trace;
      if (!t || !t.widget || !t.engine) continue;
      const key = t.widget + "/" + t.engine;
      if (!Wg.engines[key]) { lessonWaiting.push(`${lid} (${key})`); continue; }
      (lessonInputs[key] = lessonInputs[key] || []).push({ label: `lesson ${lid} trace input`, input: t.input });
      if (t.second && t.second.input) lessonInputs[key].push({ label: `lesson ${lid} second input`, input: t.second.input, columns: t.second.columns || [] });
    }
  }
}
const wanted = key => !ONLY || String(ONLY).split(",").some(x => key === x || key.startsWith(x.replace(/\/$/, "") + "/"));
const keys = Array.from(new Set([...engineKeys, ...mirrorKeys])).filter(wanted).sort();

// ---------------------------------------------------------------- the displayed code of a mirror
function displayCode(text) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const start = lines.findIndex(l => /\/\/\s*@code-start\b/.test(l));
  const end = lines.findIndex(l => /\/\/\s*@code-end\b/.test(l));
  if (start < 0 || end < 0 || end < start) throw new Error("the mirror needs a // @code-start line and a later // @code-end line");
  const isStep = l => /\/\/\s*@step\s*$/.test(l);
  const shown = [];
  for (let i = start + 1; i < end; i++) if (!isStep(lines[i])) shown.push({ src: i + 1, text: lines[i] });
  while (shown.length && !shown[0].text.trim()) shown.shift();
  while (shown.length && !shown[shown.length - 1].text.trim()) shown.pop();
  const indents = shown.filter(l => l.text.trim()).map(l => l.text.match(/^ */)[0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  shown.forEach((l, i) => { l.display = i + 1; l.text = l.text.slice(cut).replace(/\s+$/, ""); });
  const bySrc = new Map(shown.map(l => [l.src, l]));
  const stepLines = new Set();
  lines.forEach((l, i) => { if (isStep(l)) stepLines.add(i + 1); });
  return { code: shown.map(l => l.text).join("\n"), bySrc, start: start + 1, end: end + 1, stepLines, lines };
}
/** A recorded call on source line src belongs to the nearest code line above (dir -1) or below (dir 1). */
function mapLine(dc, src, dir) {
  if (!(src > dc.start && src < dc.end)) return { error: `a Steps call on source line ${src} is outside the // @code-start … // @code-end region` };
  if (!dc.stepLines.has(src)) return { error: `the Steps call on source line ${src} does not end with // @step, so it would be shown to the learner` };
  const isCode = l => l && l.text.trim() && !/^\s*\/\//.test(l.text);
  for (let s = src + dir; s > dc.start && s < dc.end; s += dir) {
    const l = dc.bySrc.get(s);
    if (isCode(l)) return { line: l.display };
  }
  return { error: `no code line ${dir < 0 ? "above" : "below"} the Steps call on source line ${src}` };
}

// ---------------------------------------------------------------- Java
function run(cmd, argv, { input, timeoutMs = 120000, cwd } = {}) {
  return new Promise(resolve => {
    const child = spawn(cmd, argv, { cwd: cwd || ROOT });
    let out = "", err = "", timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill("SIGKILL"); }, timeoutMs);
    child.stdout.on("data", d => { if (out.length < 50e6) out += d; });
    child.stderr.on("data", d => { if (err.length < 1e6) err += d; });
    child.on("error", e => { err += String(e); });
    child.on("close", code => { clearTimeout(timer); resolve({ code, out, err, timedOut }); });
    child.stdin.on("error", () => {});
    child.stdin.end(input == null ? "" : input);
  });
}
function parseJavaOutput(out) {
  const runs = [];
  let cur = null;
  for (const line of out.split("\n")) {
    let m;
    if ((m = /^SAMPLE (\d+)$/.exec(line))) { cur = { steps: [], error: null, ended: false }; runs[+m[1]] = cur; }
    else if (line.startsWith("STEP ") && cur) cur.steps.push(JSON.parse(line.slice(5)));
    else if ((m = /^END (\d+)$/.exec(line)) && cur) cur.ended = true;
    else if ((m = /^ERROR (\d+) (.*)$/.exec(line)) && cur) { cur.error = m[2]; cur.ended = true; }
  }
  return runs;
}

// ---------------------------------------------------------------- lint of the JavaScript steps
function lintSteps(key, steps, code) {
  const problems = [];
  const nLines = code.split("\n").length;
  const codeLines = code.split("\n");
  if (!steps.length) problems.push("the engine recorded no steps");
  steps.forEach((s, i) => {
    const at = `step ${i + 1}`;
    if (!s.subgoal || !String(s.subgoal).trim()) problems.push(`${at}: the subgoal is empty`);
    if (!Number.isInteger(s.line) || s.line < 1 || s.line > nLines || !codeLines[s.line - 1].trim()) problems.push(`${at}: line ${s.line} is not a code line`);
    if (!s.invariant || !String(s.invariant).trim()) problems.push(`${at}: the invariant is empty`);
    if (!s.note || !String(s.note).trim()) problems.push(`${at}: the note (what happened, in words) is empty`);
    if (!s.view) problems.push(`${at}: there is no view`);
    if (i === 0) { if (s.ask) problems.push(`${at}: the first step is shown at once, so it must not ask`); return; }
    const a = s.ask;
    if (!a) { problems.push(`${at}: every step after the first must ask for a prediction`); return; }
    if (!["choice", "number", "text"].includes(a.kind)) problems.push(`${at}: ask.kind must be choice, number or text`);
    if (!a.prompt || !String(a.prompt).trim()) problems.push(`${at}: the prompt is empty`);
    if (a.kind === "choice" && (!Array.isArray(a.options) || a.options.length < 2 || !a.options.includes(a.answer))) problems.push(`${at}: a choice needs at least two options, and the answer must be one of them`);
    if (a.kind === "choice" && Array.isArray(a.options) && new Set(a.options).size !== a.options.length) problems.push(`${at}: two options are the same`);
    if (a.kind === "number" && !(typeof a.answer === "number" && isFinite(a.answer))) problems.push(`${at}: a number question needs a finite numeric answer`);
    if (a.kind === "text" && !String(a.answer).length) problems.push(`${at}: a text question needs an answer`);
    if (a.kind && !Wg.checkAnswer(a, a.kind === "number" ? String(a.answer) : a.answer)) problems.push(`${at}: the expected answer does not pass its own check`);
  });
  return problems;
}
const show = s => `${JSON.stringify(s.subgoal)} line ${s.line} ${canon(s.vars)}`;

// ---------------------------------------------------------------- main
let failures = 0;
const results = [];
// /tmp is not kept between commands in some sandboxes, so the scratch folder lives in .work/
fs.mkdirSync(path.join(ROOT, ".work/tmp"), { recursive: true });
const tmp = fs.mkdtempSync(path.join(ROOT, ".work/tmp", "verify-widgets-"));
const classes = path.join(tmp, "classes");
let javaReady = false, javaError = "";
{
  const stepsJava = path.join(MIRRORS, "Steps.java");
  if (!fs.existsSync(stepsJava)) javaError = `${rel(stepsJava)} is missing`;
  else {
    const r = spawnSync(JAVAC, ["--release", "21", "-d", classes, stepsJava], { encoding: "utf8" });
    if (r.status !== 0) javaError = `javac failed for ${rel(stepsJava)}:\n${r.stderr || r.error}`;
    else javaReady = true;
  }
}
const javaVersion = (spawnSync(JAVA, ["-version"], { encoding: "utf8" }).stderr || "").split("\n")[0].trim();

async function verify(key) {
  const res = { key, ok: false, problems: [], inputs: 0, steps: 0 };
  const fn = Wg.engines[key];
  const mirror = path.join(MIRRORS, key + ".java");
  const list = samples[key];
  if (!catKeys.includes(key)) res.problems.push(`"${key}" is not in the catalogue (src/content/widgets.js)`);
  if (!fn) res.problems.push(`no JavaScript engine registers "${key}" (DSA.widgets.engine in src/app/widgets/)`);
  if (!fs.existsSync(mirror)) res.problems.push(`the Java mirror ${rel(mirror)} is missing`);
  if (!Array.isArray(list) || list.length < 2) res.problems.push(`${rel(SAMPLES)} needs at least two samples for "${key}"`);
  if (res.problems.length) return res;
  let dc;
  try { dc = displayCode(fs.readFileSync(mirror, "utf8")); } catch (e) { res.problems.push(`${rel(mirror)}: ${e.message}`); return res; }
  if (dc.code !== fn.spec.code) {
    const a = dc.code.split("\n"), b = fn.spec.code.split("\n");
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    res.problems.push(`the engine's code differs from the mirror's method at line ${i + 1}:\n      Java: ${JSON.stringify(a[i] ?? "(end)")}\n      JS:   ${JSON.stringify(b[i] ?? "(end)")}`);
    return res;
  }
  const inputs = [];
  list.forEach((s, i) => {
    if (!s || typeof s !== "object" || !s.input) { res.problems.push(`sample ${i + 1}: write it as { "note": "…", "input": { … } }`); return; }
    inputs.push({ label: `sample ${i + 1}${s.note ? ` (${s.note})` : ""}`, input: s.input });
  });
  if (fn.spec.example) inputs.push({ label: "the example input", input: fn.spec.example });
  for (const x of lessonInputs[key] || []) inputs.push(Object.assign({}, x));
  const js = [];
  for (const it of inputs) {
    const v = Wg.validate(key, it.input);
    if (!v.ok) { res.problems.push(`${it.label} is not a valid input: ${v.errors.map(e => e.message).join("; ")}`); js.push(null); continue; }
    it.input = v.input;
    try {
      const r = fn(JSON.parse(JSON.stringify(v.input)));
      const steps = JSON.parse(JSON.stringify(r.steps));
      const lint = lintSteps(key, r.steps, r.code);
      if (lint.length) res.problems.push(`${it.label}: ${lint.slice(0, 6).join("; ")}${lint.length > 6 ? ` (and ${lint.length - 6} more)` : ""}`);
      js.push(steps);
    } catch (e) { res.problems.push(`${it.label}: the JavaScript engine threw ${e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e}`); js.push(null); }
  }
  // The catalogue's "vars" are a contract: every listed variable is recorded by some step, and a
  // lesson's trace-table columns are recorded on that lesson's second input.
  const contract = ((catalogue.find(w => w.id === key.split("/")[0]) || { engines: [] }).engines.find(e => e.id === key.split("/")[1]) || {}).vars || [];
  const seenVars = new Set();
  js.forEach(st => (st || []).forEach(x => Object.keys(x.vars || {}).forEach(v => seenVars.add(v))));
  const unrecorded = contract.filter(v => !seenVars.has(v));
  if (unrecorded.length) res.problems.push(`the catalogue promises variables that no step records: ${unrecorded.join(", ")}`);
  inputs.forEach((it, i) => {
    if (!it.columns || !js[i]) return;
    const rec = new Set(); js[i].forEach(x => Object.keys(x.vars || {}).forEach(v => rec.add(v)));
    const bad = it.columns.filter(c => !rec.has(c));
    if (bad.length) res.problems.push(`${it.label}: trace-table columns not recorded by the engine on this input: ${bad.join(", ")}`);
  });
  if (!javaReady) { res.problems.push(javaError || "JDK 21 is not available"); return res; }
  const r = await run(JAVA, ["-Xss16m", "--source", "21", "-cp", classes, mirror], { input: JSON.stringify(inputs.map(x => x.input)) });
  if (r.timedOut) { res.problems.push(`the Java mirror timed out`); return res; }
  if (/error:/.test(r.err) && r.code !== 0) { res.problems.push(`the Java mirror does not compile with Java 21:\n${r.err.slice(0, 2500)}`); return res; }
  const runs = parseJavaOutput(r.out);
  inputs.forEach((it, i) => {
    const jr = runs[i], mine = js[i];
    if (!mine) return;
    if (!jr) { res.problems.push(`${it.label}: the Java mirror printed nothing for it${r.err ? `\n${r.err.slice(0, 1500)}` : ""}`); return; }
    if (jr.error) { res.problems.push(`${it.label}: the Java mirror threw ${jr.error}`); return; }
    if (!jr.ended) { res.problems.push(`${it.label}: the Java run did not finish${r.err ? `\n${r.err.slice(0, 1500)}` : ""}`); return; }
    const java = [];
    for (const s of jr.steps) {
      const m = mapLine(dc, s.src, s.dir);
      if (m.error) { res.problems.push(`${it.label}: ${m.error}`); return; }
      java.push({ subgoal: s.subgoal, line: m.line, vars: s.vars });
    }
    const count = Math.max(java.length, mine.length);
    for (let k = 0; k < count; k++) {
      const a = java[k], b = mine[k];
      const same = a && b && a.subgoal === b.subgoal && a.line === b.line && canon(a.vars) === canon(b.vars);
      if (!same) {
        res.problems.push(`${it.label}: step ${k + 1} differs\n      Java: ${a ? show(a) : "(no more steps)"}\n      JS:   ${b ? show(b) : "(no more steps)"}${k ? `\n      (step ${k} was ${show(java[k - 1])})` : ""}`);
        return;
      }
    }
    res.inputs++;
    res.steps += java.length;
    if (VERBOSE) {
      console.log(`  ${key} · ${it.label}: ${java.length} steps`);
      java.forEach((s, k) => console.log(`    ${String(k + 1).padStart(3)}  ${show(s)}`));
    }
  });
  res.ok = !res.problems.length;
  return res;
}

const queue = keys.slice();
async function worker() { while (queue.length) { const k = queue.shift(); results.push(await verify(k)); } }
await Promise.all(Array.from({ length: Math.min(JOBS, queue.length || 1) }, worker));
fs.rmSync(tmp, { recursive: true, force: true });
results.sort((a, b) => a.key.localeCompare(b.key));

console.log(`verify-widgets: ${javaVersion || "Java not found"} · ${jsFiles.length} widget files · ${engineKeys.length} engines registered`);
for (const r of results) {
  if (r.ok) console.log(`  ok    ${r.key.padEnd(34)} ${r.inputs} inputs, ${r.steps} steps match`);
  else { failures++; console.log(`  FAIL  ${r.key}`); for (const p of r.problems) console.log(`        - ${p}`); }
}
const pending = catKeys.filter(k => !Wg.engines[k] && wanted(k));
if (pending.length) {
  const byWidget = {};
  for (const k of pending) { const [w, e] = k.split("/"); (byWidget[w] = byWidget[w] || []).push(e); }
  console.log(`  not built yet (${pending.length}): ${Object.entries(byWidget).map(([w, es]) => `${w} (${es.length})`).join(", ")}`);
  if (STRICT) failures += pending.length;
}
const lessonCount = Object.values(lessonInputs).reduce((a, l) => a + l.length, 0);
if (lessonCount) console.log(`  lesson traces: ${lessonCount} input${lessonCount === 1 ? "" : "s"} verified with their engines`);
if (lessonWaiting.length) console.log(`  lesson traces waiting for an engine: ${lessonWaiting.join(", ")}`);
const passed = results.filter(r => r.ok);
console.log(failures ? `verify-widgets: ${failures} problem${failures === 1 ? "" : "s"}` : `verify-widgets: all ${passed.length} engines match their Java mirrors (${passed.reduce((a, r) => a + r.inputs, 0)} inputs, ${passed.reduce((a, r) => a + r.steps, 0)} steps)`);
process.exit(failures ? 1 : 0);
