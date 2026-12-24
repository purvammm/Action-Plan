#!/usr/bin/env node
// check-real-hashmap.mjs · proves that the hashmap/put-get model reproduces java.util.HashMap.
//
// For the samples, the engine's example and several hundred generated inputs (mixed Integer and
// String keys, equal hashCodes such as "Aa"/"BB", keys whose high bits matter, capacities from 1
// to 128, long chains that make treeifyBin resize and chains that become tree bins), it
//   1. runs practice/widgets/hashmap/put-get.java with
//        --add-opens java.base/java.util=ALL-UNNAMED -Dhashmap.reflect=true
//      so that, after each run, the mirror reads HashMap.table and HashMap.threshold of a real
//      HashMap holding the same keys and fails unless the table length, the threshold, every
//      bucket's chain (in order) and the set of TreeNode bins equal the model's ("CHECK ok");
//   2. runs the JavaScript engine (src/app/widgets/hashmap.js) on the same input and fails
//      unless its steps (subgoal and variables) equal the mirror's, step by step.
// tools/verify-widgets.mjs does step 2 for the samples, without reflection; this script widens
// both checks. Usage: node practice/widgets/hashmap/check-real-hashmap.mjs [--count 400] [--seed 7]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? Number(args[i + 1]) : def; };
const COUNT = opt("--count", 400), SEED = opt("--seed", 7);

function findJava21() {
  const cands = [process.env.JAVA21_HOME && path.join(process.env.JAVA21_HOME, "bin"), "/root/.local/share/mise/installs/java/corretto-21.0.13.1.2/bin"].filter(Boolean);
  const base = "/root/.local/share/mise/installs/java";
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base)) if (/^(corretto-)?21\.\d/.test(d)) cands.push(path.join(base, d, "bin"));
  for (const c of cands) if (fs.existsSync(path.join(c, "java"))) return c;
  return "";
}
const JBIN = findJava21();
const JAVA = JBIN ? path.join(JBIN, "java") : "java", JAVAC = JBIN ? path.join(JBIN, "javac") : "javac";

// ---------------------------------------------------------------- the engine, as the verifier loads it
const catalogue = (await import(pathToFileURL(path.join(ROOT, "src/content/widgets.js")).href)).widgets;
const sandbox = { console, setTimeout, clearTimeout };
sandbox.window = sandbox;
sandbox.DSA = { C: { widgets: catalogue } };
vm.createContext(sandbox);
for (const f of ["_framework.js", "hashmap.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "src/app/widgets", f), "utf8"), sandbox, { filename: f });
const W = sandbox.DSA.widgets;
const KEY = "hashmap/put-get";

// ---------------------------------------------------------------- inputs
let s = SEED >>> 0;
const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const POOL = ["Aa", "BB", "AaAa", "BBBB", "AaBB", "BBAa", "apple", "pear", "fig", "a", "b", "hello", "Rail", "Saathi", "Pune", "Delhi", "zz", "", "Ea", "FB"];
function gen(i) {
  const capacity = pick([1, 2, 4, 8, 16, 16, 32, 64, 128]);
  const mode = i % 5;
  const keys = [];
  const n = int(0, 20);
  if (mode === 0) {                                     // one long chain: treeify or resize
    const step = pick([16, 32, 64, 128, 256]);
    const m = int(8, 14);
    for (let k = 0; k < m; k++) keys.push(k * step);
  }
  while (keys.length < n || (mode === 0 && keys.length < 9)) {
    const r = rnd();
    if (keys.length && r < 0.1) keys.push(pick(keys));                       // a repeated key
    else if (r < 0.45) keys.push(int(-60, 60));
    else if (r < 0.6) keys.push(pick([16, 32, 64]) * int(-6, 6));
    else if (r < 0.75) keys.push(int(-1, 1) * 65536 + int(-3, 3));            // the high bits matter
    else keys.push(pick(POOL) + (rnd() < 0.3 ? String(int(0, 9)) : ""));
  }
  return { keys: keys.slice(0, 20), capacity };
}
const inputs = [];
const samples = JSON.parse(fs.readFileSync(path.join(ROOT, "practice/widgets/samples.json"), "utf8"))[KEY] || [];
for (const x of samples) inputs.push({ label: "sample: " + x.note, input: x.input });
inputs.push({ label: "the engine's example", input: W.engines[KEY].spec.example });
for (let i = 0; i < COUNT; i++) inputs.push({ label: "generated " + (i + 1), input: gen(i) });

const failures = [];
const valid = [];
for (const it of inputs) {
  const v = W.validate(KEY, it.input);
  if (!v.ok) { failures.push(`${it.label}: not a valid input: ${v.errors.map(e => e.message).join("; ")} ${JSON.stringify(it.input)}`); continue; }
  valid.push({ label: it.label, input: v.input });
}

// ---------------------------------------------------------------- Java with reflection
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hashmap-check-"));
const c = spawnSync(JAVAC, ["--release", "21", "-d", tmp, path.join(ROOT, "practice/widgets/Steps.java")], { encoding: "utf8" });
if (c.status !== 0) { console.error(c.stderr); process.exit(1); }
const r = spawnSync(JAVA, ["-Xss16m", "--add-opens", "java.base/java.util=ALL-UNNAMED", "-Dhashmap.reflect=true", "--source", "21", "-cp", tmp, path.join(ROOT, "practice/widgets/hashmap/put-get.java")], { input: JSON.stringify(valid.map(x => x.input)), encoding: "utf8", maxBuffer: 1 << 28 });
fs.rmSync(tmp, { recursive: true, force: true });
if (r.status !== 0 && !r.stdout) { console.error(r.stderr); process.exit(1); }
const runs = [];
let cur = null;
for (const line of r.stdout.split("\n")) {
  let m;
  if ((m = /^SAMPLE (\d+)$/.exec(line))) { cur = { steps: [], check: null, error: null }; runs[+m[1]] = cur; }
  else if (line.startsWith("STEP ") && cur) cur.steps.push(JSON.parse(line.slice(5)));
  else if (line.startsWith("CHECK ") && cur) cur.check = line.slice(6);
  else if ((m = /^ERROR \d+ (.*)$/.exec(line)) && cur) cur.error = m[1];
}

// ---------------------------------------------------------------- compare
const canon = W._h.canon;
let tables = new Set(), treeRuns = 0, resized = 0, checked = 0, lazy = 0;
valid.forEach((it, i) => {
  const jr = runs[i];
  if (!jr) { failures.push(`${it.label}: no Java output`); return; }
  if (jr.error) { failures.push(`${it.label}: ${jr.error} ${JSON.stringify(it.input)}`); return; }
  if (!jr.check || !jr.check.startsWith("ok")) { failures.push(`${it.label}: the reflection check did not run`); return; }
  checked++;
  if (/lazy/.test(jr.check)) lazy++;
  const m = /table\.length=(\d+) .*treeBins=(\d+)/.exec(jr.check);
  if (m) { tables.add(+m[1]); if (+m[2] > 0) treeRuns++; if (+m[1] > it.input.capacity) resized++; }
  const js = W.engines[KEY](JSON.parse(JSON.stringify(it.input))).steps;
  const n = Math.max(js.length, jr.steps.length);
  for (let k = 0; k < n; k++) {
    const a = jr.steps[k], b = js[k];
    if (!a || !b || a.subgoal !== b.subgoal || canon(a.vars) !== canon(b.vars)) {
      failures.push(`${it.label}: step ${k + 1} differs\n    Java: ${a ? a.subgoal + " " + canon(a.vars) : "(none)"}\n    JS:   ${b ? b.subgoal + " " + canon(b.vars) : "(none)"}\n    input ${JSON.stringify(it.input)}`);
      return;
    }
  }
});
console.log(`check-real-hashmap: ${(r.stderr.match(/openjdk version "[^"]+"/) || [""])[0] || "JDK 21"} · ${valid.length} inputs`);
console.log(`  reflection check against java.util.HashMap: ${checked} of ${valid.length} runs ok (final table lengths ${[...tables].sort((a, b) => a - b).join(", ")}; ${resized} runs resized; ${treeRuns} ended with a tree bin; ${lazy} with no keys, where the real map has no table yet)`);
console.log(`  JavaScript engine against the mirror, step by step: ${valid.length - failures.length} of ${valid.length} identical`);
for (const f of failures.slice(0, 10)) console.log("  FAIL " + f);
process.exit(failures.length ? 1 : 0);
