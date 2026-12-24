#!/usr/bin/env node
// run-examples.mjs · the example runner for lessons.
// Runs every worked-example file named in a lesson (java --source 21 <file> with JDK 21) and
// compares its standard output with the output the page shows; compiles every pattern template
// with javac --release 21; and compiles every Java file under labs/ that is marked runnable.
// Results go to generated/examples.json. Usage: node tools/run-examples.mjs [--module m05] [--force]
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { ROOT, HarnessCore } from "./lib/problems.mjs";
import { loadModule } from "./lib/content.mjs";

const args = process.argv.slice(2);
const MODULE = (() => { const i = args.indexOf("--module"); return i >= 0 ? args[i + 1] : null; })();
const FORCE = args.includes("--force");
const base = "/root/.local/share/mise/installs/java";
let JBIN = process.env.JAVA21_HOME ? path.join(process.env.JAVA21_HOME, "bin") : null;
if (!JBIN && fs.existsSync(base)) for (const d of fs.readdirSync(base)) if (/^(corretto-)?21\.\d/.test(d) && fs.existsSync(path.join(base, d, "bin/java"))) JBIN = path.join(base, d, "bin");
const JAVA = JBIN ? path.join(JBIN, "java") : "java", JAVAC = JBIN ? path.join(JBIN, "javac") : "javac";
const JAVA_VERSION = (spawnSync(JAVA, ["-version"], { encoding: "utf8" }).stderr || "").split("\n")[0].trim();

function run(cmd, argv, cwd, input, timeoutMs = 60000) {
  return new Promise(resolve => {
    const t0 = Date.now();
    const c = spawn(cmd, argv, { cwd });
    let out = "", err = "";
    const timer = setTimeout(() => c.kill("SIGKILL"), timeoutMs);
    c.stdout.on("data", d => out += d); c.stderr.on("data", d => err += d);
    c.on("close", code => { clearTimeout(timer); resolve({ code, out, err, ms: Date.now() - t0 }); });
    c.stdin.end(input || "");
  });
}
const norm = s => String(s).replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n+$/, "");
/** Writes the results only when an entry changed, so reruns do not touch committed files. */
function writeIfChanged(file, results, prev) {
  const same = prev && JSON.stringify(prev.files || {}) === JSON.stringify(results.files);
  if (same && prev.java === results.java) return;
  fs.writeFileSync(file, JSON.stringify(results, null, 1));
}

const outline = await import(pathToFileURL(path.join(ROOT, "src/content/outline.js")).href);
// One results file per module, so that several authors can run this at the same time.
const resultsDir = path.join(ROOT, "generated/examples");
fs.mkdirSync(resultsDir, { recursive: true });
let failed = 0, ran = 0, cached = 0;
const tmp = path.join(ROOT, ".work/examples"); fs.mkdirSync(tmp, { recursive: true });

for (const mod of outline.modules) {
  if (MODULE && mod.id !== MODULE) continue;
  const m = await loadModule(mod.id);
  if (!m) continue;
  const resultsFile = path.join(resultsDir, mod.id + ".json");
  const prev = fs.existsSync(resultsFile) ? JSON.parse(fs.readFileSync(resultsFile, "utf8")) : { files: {} };
  const results = { java: JAVA_VERSION, ranAt: new Date().toISOString(), files: {} };
  const jobs = [];
  for (const [lid, l] of Object.entries(m.lessons || {})) {
    for (const t of (l.example && l.example.tabs) || []) if (t.file) jobs.push({ kind: "example", lid, file: t.file, output: t.output, stdin: t.stdin, illustrative: t.illustrative });
    if (l.template && l.template.file) jobs.push({ kind: "template", lid, file: l.template.file });
    for (const x of l.extraFiles || []) jobs.push({ kind: x.run ? "example" : "template", lid, file: x.file, output: x.output, stdin: x.stdin });
  }
  for (const x of (m.lab && m.lab.files) || []) if (/\.java$/.test(x)) jobs.push({ kind: "template", lid: mod.id + " lab", file: x });
  for (const j of jobs) {
    const abs = path.join(ROOT, j.file);
    if (!fs.existsSync(abs)) { console.log(`  FAIL ${j.lid}: missing ${j.file}`); failed++; continue; }
    const src = fs.readFileSync(abs, "utf8");
    const key = j.file;
    const hash = HarnessCore.hash64(src + "\u0000" + (j.output || "") + "\u0000" + (j.stdin || "") + j.kind);
    if (!FORCE && prev.files[key] && prev.files[key].hash === hash && prev.files[key].ok) { cached++; results.files[key] = prev.files[key]; continue; }
    let r, entry = { hash, kind: j.kind, lesson: j.lid };
    if (j.kind === "template") {
      const outDir = path.join(tmp, "t-" + path.basename(abs, ".java")); fs.rmSync(outDir, { recursive: true, force: true }); fs.mkdirSync(outDir, { recursive: true });
      r = await run(JAVAC, ["--release", "21", "-encoding", "UTF-8", "-Xlint:none", "-d", outDir, abs], path.dirname(abs));
      entry.ok = r.code === 0; if (!entry.ok) entry.error = r.err.slice(0, 2000);
    } else {
      if (j.illustrative) { entry.ok = true; entry.skipped = "illustrative"; results.files[key] = entry; continue; }
      r = await run(JAVA, ["--source", "21", path.basename(abs)], path.dirname(abs), j.stdin);
      entry.output = r.out; entry.ms = r.ms;
      if (r.code !== 0) { entry.ok = false; entry.error = (r.err || "").slice(0, 2000); }
      else if (j.output != null && norm(r.out) !== norm(j.output)) { entry.ok = false; entry.error = "output differs from the page.\n--- page ---\n" + j.output + "\n--- actual ---\n" + r.out; }
      else entry.ok = true;
    }
    ran++;
    results.files[key] = entry;
    if (!entry.ok) { failed++; console.log(`  FAIL ${j.lid} ${j.file}\n    ${String(entry.error).replace(/\n/g, "\n    ")}`); }
    else console.log(`  ok   ${j.lid} ${j.file}${j.kind === "example" ? " (" + r.ms + " ms)" : " compiles"}`);
  }
  writeIfChanged(resultsFile, results, prev);
}
// Tracing drills (src/content/drills.js): each file runs and its output must match the drill.
if (!MODULE || MODULE === "drills") {
  const drillsFile = path.join(ROOT, "src/content/drills.js");
  if (fs.existsSync(drillsFile)) {
    const drills = (await import(pathToFileURL(drillsFile).href + "?t=" + Date.now())).default || {};
    const resultsFile = path.join(resultsDir, "drills.json");
    const prev = fs.existsSync(resultsFile) ? JSON.parse(fs.readFileSync(resultsFile, "utf8")) : { files: {} };
    const results = { java: JAVA_VERSION, ranAt: new Date().toISOString(), files: {} };
    for (const d of drills.tracing || []) {
      if (!d.file) continue;
      const abs = path.join(ROOT, d.file);
      if (!fs.existsSync(abs)) { console.log(`  FAIL drill ${d.id}: missing ${d.file}`); failed++; continue; }
      const src = fs.readFileSync(abs, "utf8");
      const hash = HarnessCore.hash64(src + "\u0000" + (d.output || "") + "drill");
      if (!FORCE && prev.files[d.file] && prev.files[d.file].hash === hash && prev.files[d.file].ok) { cached++; results.files[d.file] = prev.files[d.file]; continue; }
      const r = await run(JAVA, ["--source", "21", path.basename(abs)], path.dirname(abs), d.stdin);
      const entry = { hash, kind: "drill", drill: d.id, output: r.out, ms: r.ms };
      if (r.code !== 0) { entry.ok = false; entry.error = (r.err || "").slice(0, 2000); }
      else if (norm(r.out) !== norm(d.output)) { entry.ok = false; entry.error = "output differs from the drill.\n--- drill ---\n" + d.output + "\n--- actual ---\n" + r.out; }
      else entry.ok = true;
      ran++;
      results.files[d.file] = entry;
      if (!entry.ok) { failed++; console.log(`  FAIL drill ${d.id} ${d.file}\n    ${String(entry.error).replace(/\n/g, "\n    ")}`); }
    }
    writeIfChanged(resultsFile, results, prev);
  }
}
console.log(`run-examples: ${ran} run, ${cached} cached, ${failed} failed · ${JAVA_VERSION}`);
process.exit(failed ? 1 : 0);
