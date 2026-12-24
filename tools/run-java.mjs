#!/usr/bin/env node
// run-java.mjs · the example runner for problems.
// For every core problem it generates the same harness files the course page generates, runs them
// with a real JDK 21 (java --source 21), and records the results in generated/java/<ID>.json:
//   - the reference solution passes every visible, hidden and performance test;
//   - missing expected values are filled from the reference (and checked against the brute force);
//   - performance-test hashes are computed from the reference;
//   - every "wrong version" really fails its separating test (and the reference passes it);
//   - the stress harness passes with the reference and catches each planted bug;
//   - the trace table is recorded from a real run of the instrumented reference;
//   - judge-style packages run through run-tests.sh (and run-tests.ps1 when PowerShell exists).
// Usage: node tools/run-java.mjs [--only P0560,P0001] [--module m05] [--force] [--jobs 6] [--quiet]
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { ROOT, P, HarnessCore, templates, listProblemIds, loadProblem, harnessData, readIf } from "./lib/problems.mjs";

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : true) : def; };
const FORCE = !!opt("--force", false), QUIET = !!opt("--quiet", false);
const JOBS = Number(opt("--jobs", 2));
const LIMIT_FACTOR = Number(process.env.LIMIT_FACTOR || 3);   // build machines may be busy; learners run with 1
const ONLY = opt("--only", null), MODULE = opt("--module", null);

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
const JAVA_VERSION = (spawnSync(JAVA, ["-version"], { encoding: "utf8" }).stderr || "").split("\n")[0].trim();
// PowerShell 7 for Linux (optional) runs run-tests.ps1 the way Windows would. It needs writable
// HOME and XDG folders, so it gets its own under .work/.
const PS_HOME = path.join(ROOT, ".work/home");
const PS_ENV = Object.assign({}, process.env, { HOME: PS_HOME, XDG_DATA_HOME: path.join(PS_HOME, ".local/share"), XDG_CONFIG_HOME: path.join(PS_HOME, ".config"), XDG_CACHE_HOME: path.join(PS_HOME, ".cache"), POWERSHELL_TELEMETRY_OPTOUT: "1" });
for (const d of [".local/share", ".config", ".cache"]) fs.mkdirSync(path.join(PS_HOME, d), { recursive: true });
const PWSH = ["pwsh", "/opt/microsoft/powershell/7/pwsh", path.join(ROOT, ".work/pwsh/pwsh")].find(p => spawnSync(p, ["-NoProfile", "-Command", "$PSVersionTable.PSVersion.ToString()"], { encoding: "utf8", env: PS_ENV }).status === 0) || null;

const T = templates();
const H = HarnessCore.create(T);

function run(cmd, argv, { cwd, input, timeoutMs = 60000, env } = {}) {
  return new Promise(resolve => {
    const t0 = Date.now();
    const child = spawn(cmd, argv, { cwd, env: env || process.env });
    let out = "", err = "", timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill("SIGKILL"); }, timeoutMs);
    child.stdout.on("data", d => { if (out.length < 20e6) out += d; });
    child.stderr.on("data", d => { if (err.length < 1e6) err += d; });
    child.on("close", code => { clearTimeout(timer); resolve({ code, out, err, ms: Date.now() - t0, timedOut }); });
    if (input != null) { child.stdin.on("error", () => {}); child.stdin.end(input); } else child.stdin.end();
  });
}

async function runSource(dir, file, argv = [], timeoutMs = 120000, factor = LIMIT_FACTOR) {
  fs.writeFileSync(path.join(dir, file.name), file.content);
  return run(JAVA, ["-Xss64m", "-DlimitFactor=" + factor, "--source", "21", file.name, ...argv], { cwd: dir, timeoutMs });
}

function applyWrong(code, w) {
  if (w.code) return w.code;
  if (w.find == null) throw new Error(`wrong version ${w.id} needs "find" and "replace" (or a full "code")`);
  const count = code.split(w.find).length - 1;
  if (count !== 1) throw new Error(`wrong version ${w.id}: "find" text occurs ${count} times in the reference (it must occur exactly once): ${JSON.stringify(w.find).slice(0, 120)}`);
  return code.replace(w.find, w.replace);
}

function parseResultLine(out) {
  const line = out.split("\n").find(l => l.startsWith("RESULT "));
  return line ? HarnessCore.parseResult(line) : null;
}

function inputsHash(pr) {
  const files = [pr.referenceFile, path.join(pr.dir, "tests.json"), path.join(pr.dir, "Brute.java"), path.join(pr.dir, "Gen.java"), path.join(pr.dir, "Hooks.java"), path.join(pr.dir, "Custom.java"), path.join(P.content, pr.id + ".js")];
  const text = files.map(f => readIf(f) || "").join("\u0000") + JSON.stringify(Object.values(T)) + readIf(path.join(ROOT, "src/app/harness-core.js")) + "v5";
  return HarnessCore.hash64(text);
}

// ---------------------------------------------------------------- method, design and driver problems
async function checkMethodProblem(pr, log) {
  const work = path.join(P.work, pr.id); fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
  const display = HarnessCore.stripTraceLines(pr.reference);
  const result = { id: pr.id, kind: pr.tests.kind || "method", java: JAVA_VERSION, ranAt: new Date().toISOString(), errors: [], warnings: [] };
  const page = { id: pr.id, title: pr.page.title, source: pr.page.source };
  const t = pr.tests;

  // 1. emit run: outputs of the reference for every test, plus performance hashes
  let h = harnessData(pr, {});
  let file = H.methodHarness(Object.assign({}, page, { harness: h }), display);
  let r = await runSource(work, file, ["--emit-all"]);
  if (/error:/.test(r.err) && r.code !== 0) { result.errors.push("The reference does not compile with Java 21:\n" + r.err.slice(0, 3000)); return result; }
  const outs = {};
  for (const line of r.out.split("\n")) { const m = line.match(/^OUT (\d+) (.*)$/); if (m) outs[+m[1]] = m[2]; }
  const perfHash = [], perfMs = [];
  for (const line of r.out.split("\n")) { const m = line.match(/^PERF (\d+) ([0-9a-f]{16}) ([\d.]+)$/); if (m) { perfHash[+m[1]] = m[2]; perfMs[+m[1]] = +m[3]; } }
  // Small performance answers are stored in full (better failure messages, and float tolerance
  // works), but only when every integer survives a round trip through JavaScript numbers.
  const perfOut = [];
  for (const line of r.out.split("\n")) {
    const m = line.match(/^PERFOUT (\d+) (.*)$/);
    if (!m) continue;
    const safe = (m[2].match(/-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?/g) || []).every(tok => /[.eE]/.test(tok) || Math.abs(Number(tok)) <= Number.MAX_SAFE_INTEGER);
    if (safe) { try { JSON.parse(m[2]); perfOut[+m[1]] = m[2]; } catch (e) { /* not JSON: keep the hash */ } }
  }
  const nv = (t.tests || []).length, nh = (t.hidden || []).length, np = (t.perf || []).length;
  const expected = {};
  for (let i = 0; i < nv + nh; i++) {
    const key = i < nv ? "v" + i : "h" + (i - nv);
    const src = i < nv ? t.tests[i] : t.hidden[i - nv];
    const o = outs[i + 1];
    if (o === undefined) { result.errors.push(`test ${i + 1}: the reference produced no output`); continue; }
    if (o.startsWith("<TLE>") || o.startsWith("<ERROR")) { result.errors.push(`test ${i + 1} (${src.n || ""}): the reference ${o}`); continue; }
    if (src.e === undefined) {
      if (i < nv) result.errors.push(`visible test ${i + 1} has no expected value ("e"); write it by hand`);
      expected[key] = JSON.parse(o);
    }
  }
  for (let i = 0; i < np; i++) if (!perfHash[i]) result.errors.push(`performance test ${i + 1}: the reference did not finish (${(r.out.match(/TLE.*perf.*/) || [""])[0]})`);
  if (result.errors.length) { result.log = r.out.slice(-4000); return result; }

  // 2. the full suite with the reference must pass
  h = harnessData(pr, { expected, perfHash, perfOut });
  result.suite = h.suite; result.expected = expected; result.perfHash = perfHash; result.perfOut = perfOut; result.perfMs = perfMs;
  const full = Object.assign({}, page, { harness: h });
  file = H.methodHarness(full, display);
  r = await runSource(work, file);
  const res = parseResultLine(r.out);
  if (!res || res.passed !== res.total) { result.errors.push("The reference does not pass its own suite:\n" + r.out.split("\n").filter(l => /FAIL|TLE|input|expected|actual|threw|ERROR/.test(l)).slice(0, 30).join("\n")); return result; }
  const v = HarnessCore.verifyResult(r.out.split("\n").find(l => l.startsWith("RESULT ")), pr.id, h.suite, res.total);
  if (!v.ok) result.errors.push("RESULT line did not verify: " + v.reason);
  result.total = res.total;
  result.testMs = [...r.out.matchAll(/^(PASS|FAIL|TLE )\s+#(\d+)\s+\S+\s+([\d.]+) ms/gm)].map(m => +m[3]);
  fs.writeFileSync(path.join(work, "reference-run.txt"), r.out);

  // 3. brute force agrees on every non-performance test
  if (pr.brute) {
    // rename the class and its constructors, so design brute forces with constructors compile
    const bruteAsSolution = pr.brute.replace(/\bBrute\b/g, h.target || "Solution");
    const bh = Object.assign({}, h, { perf: [] });
    const bf = H.methodHarness(Object.assign({}, page, { harness: bh }), bruteAsSolution, { className: pr.id + "B" });
    const br = await runSource(work, bf);
    const bres = parseResultLine(br.out);
    if (!bres) result.errors.push("The brute force did not run:\n" + (br.err || br.out).slice(0, 2000));
    else if (bres.passed !== bres.total) result.errors.push("The brute force disagrees with the expected values:\n" + br.out.split("\n").filter(l => /FAIL|TLE|input|expected|actual|threw/.test(l)).slice(0, 20).join("\n"));
    else result.bruteAgrees = true;
  }

  // 4. wrong versions fail their separating tests
  result.wrong = [];
  for (const w of pr.page.wrong || []) {
    const entry = { id: w.id };
    try {
      const buggy = applyWrong(display, w);
      let sepHarness;
      if (w.test) {
        sepHarness = Object.assign({}, h, { tests: [Object.assign({ n: "separating test" }, w.test)], hidden: [], perf: [] });
      } else if (w.testIndex) {
        const all = [...h.tests.map(x => Object.assign({}, x)), ...h.hidden.map(x => Object.assign({}, x))];
        const pick = all[w.testIndex - 1];
        if (!pick) throw new Error(`wrong version ${w.id}: testIndex ${w.testIndex} does not exist`);
        sepHarness = Object.assign({}, h, { tests: [pick], hidden: [], perf: [] });
      } else if (w.perf) {
        if (!h.perf[w.perf - 1]) throw new Error(`wrong version ${w.id}: perf ${w.perf} does not exist`);
        // the entry keeps its own generator and seed, so the input is the same as in the full suite
        sepHarness = Object.assign({}, h, { tests: [], hidden: [], perf: [h.perf[w.perf - 1]] });
      } else throw new Error(`wrong version ${w.id} needs "test", "testIndex" or "perf"`);
      sepHarness.suite = HarnessCore.suiteVersion(sepHarness);
      const sp = Object.assign({}, page, { harness: sepHarness });
      const refSep = await runSource(work, H.methodHarness(sp, display, { className: pr.id + "S" }), ["--emit-all"]);
      const refRes = parseResultLine(refSep.out);
      if (!refRes || refRes.passed !== refRes.total) throw new Error(`wrong version ${w.id}: the reference does not pass the separating test:\n${refSep.out.slice(-1500)}`);
      const bugSep = await runSource(work, H.methodHarness(sp, buggy, { className: pr.id + "W" }), ["--emit-all"], 120000, w.perf ? 1 : LIMIT_FACTOR);
      if (/error:/.test(bugSep.err) && !parseResultLine(bugSep.out)) throw new Error(`wrong version ${w.id} does not compile:\n${bugSep.err.slice(0, 1500)}`);
      const bugRes = parseResultLine(bugSep.out);
      if (!bugRes) throw new Error(`wrong version ${w.id}: no RESULT line\n${bugSep.out.slice(-800)}${bugSep.err.slice(-800)}`);
      if (bugRes.passed === bugRes.total) throw new Error(`wrong version ${w.id} PASSES its separating test, so the test does not separate it`);
      const outLine = bugSep.out.split("\n").find(l => l.startsWith("OUT 1 "));
      entry.buggyOutput = outLine ? outLine.slice(6) : (/TLE/.test(bugSep.out) ? "<TLE>" : "?");
      const refOut = refSep.out.split("\n").find(l => l.startsWith("OUT 1 "));
      entry.referenceOutput = refOut ? refOut.slice(6) : "";
      entry.verified = true;
      // how many tests of the full suite the wrong version fails (for information)
      const bugFull = await runSource(work, H.methodHarness(full, buggy, { className: pr.id + "F" }));
      const bf = parseResultLine(bugFull.out);
      entry.fullSuite = bf ? `${bf.passed}/${bf.total}` : "did not finish";
      fs.writeFileSync(path.join(pr.solDir, "wrong-" + w.id + ".java"), "// Wrong version " + w.id + " of " + pr.id + ": " + (w.label || "") + " (generated from the reference by tools/run-java.mjs)\n" + buggy);
      if (w.stress) {
        if (!h.stress) throw new Error(`wrong version ${w.id} is marked stress, but the problem has no stress test (needs Brute.java, Gen.stressInput and tests.json "stress")`);
        const sf = H.stressHarness(full, buggy);
        const sr = await runSource(work, sf, [String(h.stress.seed), String(h.stress.trials)]);
        if (!/STRESS FAIL/.test(sr.out)) throw new Error(`the stress test did not catch wrong version ${w.id}:\n${sr.out.slice(-1200)}${sr.err.slice(-600)}`);
        entry.stressCaught = (sr.out.match(/Mismatch on trial (\d+)/) || [])[1] || "yes";
      }
    } catch (e) { entry.verified = false; result.errors.push(String(e.message || e)); }
    result.wrong.push(entry);
  }

  // 5. stress harness passes with the reference
  if (h.stress) {
    const sf = H.stressHarness(full, display);
    const sr = await runSource(work, sf, [String(h.stress.seed), String(h.stress.trials)]);
    if (!/STRESS PASS/.test(sr.out)) result.errors.push("The stress test fails with the reference:\n" + (sr.out + sr.err).slice(-2000));
    else result.stressPass = true;
  }

  // 6. trace table from the instrumented reference
  if (t.trace) {
    try { result.trace = await recordTrace(pr, h, work); }
    catch (e) { result.errors.push("trace: " + e.message); }
  }
  return result;
}

async function recordTrace(pr, h, work) {
  const cls = pr.id + "T";
  const traceClass = `class Trace {\n    static final java.util.List<java.util.Map<String, String>> ROWS = new java.util.ArrayList<>();\n    static void row(Object... kv) {\n        if (ROWS.size() >= 60) return;\n        java.util.Map<String, String> m = new java.util.LinkedHashMap<>();\n        for (int i = 0; i + 1 < kv.length; i += 2) { Object v = kv[i + 1]; m.put(String.valueOf(kv[i]), v instanceof String || v instanceof Character ? String.valueOf(v) : ${cls}.canon(v)); }\n        ROWS.add(m);\n    }\n}`;
  const page = { id: pr.id, title: pr.page.title, source: pr.page.source };
  const th = Object.assign({}, h, { tests: [{ a: pr.tests.trace.a, ops: pr.tests.trace.ops, n: "trace" }], hidden: [], perf: [] });
  let file = H.methodHarness(Object.assign({}, page, { harness: th }), pr.reference + "\n\n" + traceClass, { className: cls });
  file.content = file.content.replace("        System.out.println();\n        String p = pattern.toString();", "        System.out.println();\n        StringBuilder tj = new StringBuilder(\"[\");\n        for (int r = 0; r < Trace.ROWS.size(); r++) { if (r > 0) tj.append(','); tj.append('{'); int c = 0; for (Map.Entry<String, String> e : Trace.ROWS.get(r).entrySet()) { if (c++ > 0) tj.append(','); tj.append(quote(e.getKey())).append(':').append(quote(e.getValue())); } tj.append('}'); }\n        System.out.println(\"TRACE \" + tj.append(']'));\n        String p = pattern.toString();");
  const r = await runSource(work, file, ["--emit-all"]);
  const line = r.out.split("\n").find(l => l.startsWith("TRACE "));
  if (!line) throw new Error("no trace rows printed:\n" + (r.out + r.err).slice(-1500));
  const rows = JSON.parse(line.slice(6));
  if (!rows.length) throw new Error("the instrumented reference recorded no rows (add Trace.row(...) calls marked // @trace)");
  const ret = (r.out.split("\n").find(l => l.startsWith("OUT 1 ")) || "").slice(6);
  return { input: pr.tests.trace, rows, returned: ret, truncated: rows.length >= 60 };
}

// ---------------------------------------------------------------- judge-style (standard input) problems
async function checkStdinProblem(pr, log) {
  const work = path.join(P.work, pr.id); fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
  const result = { id: pr.id, kind: "stdin", java: JAVA_VERSION, ranAt: new Date().toISOString(), errors: [], warnings: [] };
  const t = pr.tests;
  const page = { id: pr.id, title: pr.page.title, source: pr.page.source };
  const display = HarnessCore.stripTraceLines(pr.reference);
  // compile the reference, the checker and the generator once
  let h = harnessData(pr, {});
  const tools = path.join(work, "tools"); fs.mkdirSync(tools, { recursive: true });
  const pkg0 = H.judgePackage(Object.assign({}, page, { harness: h }), display);
  for (const f of pkg0) { const fp = path.join(tools, f.name); fs.mkdirSync(path.dirname(fp), { recursive: true }); fs.writeFileSync(fp, f.content); }
  const comp = await run(JAVAC, ["--release", "21", "-encoding", "UTF-8", "-d", "build", "Main.java", "Checker.java", ...(pr.gen ? ["Gen.java"] : [])], { cwd: tools });
  if (comp.code !== 0) { result.errors.push("Compilation failed:\n" + comp.err.slice(0, 3000)); return result; }
  if (pr.brute) {
    fs.writeFileSync(path.join(tools, "Brute.java"), pr.brute);
    const bc = await run(JAVAC, ["--release", "21", "-encoding", "UTF-8", "-d", "brute", "Brute.java"], { cwd: tools });
    if (bc.code !== 0) result.errors.push("Brute.java does not compile:\n" + bc.err.slice(0, 1500));
  }
  const runMain = (input, cp = "build", cls = "Main") => run(JAVA, ["-Xss64m", "-cp", cp, cls], { cwd: tools, input, timeoutMs: 20000 });
  const stdinOut = {};
  const lists = [["v", t.tests || []], ["h", t.hidden || []]];
  for (const [key, list] of lists) for (let i = 0; i < list.length; i++) {
    const x = list[i];
    const r = await runMain(x.in);
    if (r.code !== 0 || r.timedOut) { result.errors.push(`${key}${i} (${x.n || ""}): the reference failed: ${r.timedOut ? "time limit" : r.err.slice(0, 500)}`); continue; }
    if (x.out == null) { if (key === "v") result.errors.push(`visible test ${i + 1} has no expected output ("out")`); stdinOut[key + i] = r.out; }
    else {
      fs.writeFileSync(path.join(tools, "e.txt"), x.out); fs.writeFileSync(path.join(tools, "a.txt"), r.out); fs.writeFileSync(path.join(tools, "i.txt"), x.in);
      const c = await run(JAVA, ["-cp", "build", "Checker", "--compare", "i.txt", "e.txt", "a.txt"], { cwd: tools });
      if (c.code !== 0) result.errors.push(`${key}${i} (${x.n || ""}): the reference output does not match the expected output: ${c.out.trim()}`);
    }
    if (pr.brute) {
      const b = await runMain(x.in, "brute", "Brute");
      fs.writeFileSync(path.join(tools, "e.txt"), x.out != null ? x.out : r.out); fs.writeFileSync(path.join(tools, "a.txt"), b.out); fs.writeFileSync(path.join(tools, "i.txt"), x.in);
      const c = await run(JAVA, ["-cp", "build", "Checker", "--compare", "i.txt", "e.txt", "a.txt"], { cwd: tools });
      if (c.code !== 0) result.errors.push(`${key}${i} (${x.n || ""}): the brute force disagrees: ${c.out.trim()}`);
    }
  }
  const perfHash = [], perfMs = [];
  for (let i = 0; i < (t.perf || []).length; i++) {
    const p = t.perf[i];
    const g = await run(JAVA, ["-cp", "build", "Gen", ...String(p.args).trim().split(/\s+/)], { cwd: tools, timeoutMs: 60000 });
    if (g.code !== 0) { result.errors.push(`perf ${i + 1}: Gen failed: ${g.err.slice(0, 500)}`); continue; }
    const r = await runMain(g.out);
    if (r.code !== 0 || r.timedOut) { result.errors.push(`perf ${i + 1}: the reference failed: ${r.timedOut ? "time limit" : r.err.slice(0, 500)}`); continue; }
    fs.writeFileSync(path.join(tools, "a.txt"), r.out);
    const hh = await run(JAVA, ["-cp", "build", "Checker", "--emit-hash", "a.txt"], { cwd: tools });
    perfHash[i] = hh.out.trim(); perfMs[i] = r.ms;
  }
  if (result.errors.length) return result;
  h = harnessData(pr, { stdinOut, perfHash });
  result.suite = h.suite; result.stdinOut = stdinOut; result.perfHash = perfHash; result.perfMs = perfMs;
  const full = Object.assign({}, page, { harness: h });

  const runPackage = async (code, label) => {
    const dir = path.join(work, "pkg-" + label); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    for (const f of H.judgePackage(full, code)) { const fp = path.join(dir, f.name); fs.mkdirSync(path.dirname(fp), { recursive: true }); fs.writeFileSync(fp, f.content); }
    const env = Object.assign({}, process.env, { PATH: (JBIN ? JBIN + ":" : "") + process.env.PATH });
    const r = await run("bash", ["run-tests.sh"], { cwd: dir, env, timeoutMs: 300000 });
    return { r, res: parseResultLine(r.out), dir, env };
  };
  const ref = await runPackage(display, "ref");
  if (!ref.res || ref.res.passed !== ref.res.total) { result.errors.push("run-tests.sh with the reference did not pass:\n" + ref.r.out.slice(-2500) + ref.r.err.slice(-500)); return result; }
  const v = HarnessCore.verifyResult(ref.r.out.split("\n").find(l => l.startsWith("RESULT ")), pr.id, h.suite, ref.res.total);
  if (!v.ok) result.errors.push("RESULT line from run-tests.sh did not verify: " + v.reason);
  result.total = ref.res.total;
  if (PWSH) {
    const pr2 = await run(PWSH, ["-NoProfile", "-File", "run-tests.ps1"], { cwd: ref.dir, env: Object.assign({}, PS_ENV, { PATH: ref.env.PATH }), timeoutMs: 300000 });
    const pres = parseResultLine(pr2.out);
    if (!pres || pres.passed !== pres.total) result.errors.push("run-tests.ps1 (PowerShell " + PWSH + ") did not pass:\n" + (pr2.out + pr2.err).slice(-2000));
    else result.powershell = true;
  }
  result.wrong = [];
  for (const w of pr.page.wrong || []) {
    const entry = { id: w.id };
    try {
      const buggy = applyWrong(display, w);
      const b = await runPackage(buggy, w.id);
      if (!b.res) throw new Error(`wrong version ${w.id}: no RESULT line\n${b.r.out.slice(-1000)}`);
      const idx = w.testIndex;
      if (!idx) throw new Error(`wrong version ${w.id} of a judge-style problem needs "testIndex" (1-based test number in tests/)`);
      if (b.res.pattern[idx - 1] !== "0") throw new Error(`wrong version ${w.id} passes test ${idx}, so that test does not separate it (pattern ${b.res.pattern})`);
      entry.fullSuite = `${b.res.passed}/${b.res.total}`; entry.verified = true;
      fs.writeFileSync(path.join(pr.solDir, "wrong-" + w.id + ".java"), "// Wrong version " + w.id + " of " + pr.id + ": " + (w.label || "") + " (generated from the reference by tools/run-java.mjs)\n" + buggy);
    } catch (e) { entry.verified = false; result.errors.push(String(e.message || e)); }
    result.wrong.push(entry);
  }
  return result;
}

// ---------------------------------------------------------------- main
async function main() {
  fs.mkdirSync(P.generated, { recursive: true }); fs.mkdirSync(P.work, { recursive: true });
  let ids = listProblemIds();
  if (ONLY) ids = ids.filter(id => String(ONLY).split(",").includes(id));
  const problems = [];
  for (const id of ids) {
    try {
      const pr = await loadProblem(id);
      if (MODULE && pr.page.module !== MODULE) continue;
      if (!pr.tests || !pr.reference) { problems.push({ id, skip: "no tests.json or reference solution yet" }); continue; }
      problems.push(pr);
    } catch (e) { problems.push({ id, error: e }); }
  }
  console.log(`run-java: ${problems.length} problems · ${JAVA_VERSION} · ${JOBS} parallel jobs${PWSH ? " · PowerShell found" : " · no PowerShell"}`);
  let failed = 0, skipped = 0, cached = 0, done = 0;
  const queue = problems.slice();
  async function worker() {
    while (queue.length) {
      const pr = queue.shift();
      if (pr.skip) { skipped++; if (!QUIET) console.log(`  skip ${pr.id}: ${pr.skip}`); continue; }
      if (pr.error) { failed++; console.log(`  FAIL ${pr.id}: could not load: ${pr.error.message}`); continue; }
      const outFile = path.join(P.generated, pr.id + ".json");
      const hash = inputsHash(pr);
      if (!FORCE && fs.existsSync(outFile)) {
        const prev = JSON.parse(fs.readFileSync(outFile, "utf8"));
        if (prev.inputsHash === hash && !(prev.errors || []).length) { cached++; done++; continue; }
      }
      const t0 = Date.now();
      let result;
      try { result = pr.kind === "stdin" ? await checkStdinProblem(pr) : await checkMethodProblem(pr); }
      catch (e) { result = { id: pr.id, errors: [String(e.stack || e)] }; }
      result.inputsHash = hash; result.seconds = Math.round((Date.now() - t0) / 100) / 10;
      fs.writeFileSync(outFile, JSON.stringify(result, null, 1));
      done++;
      if (result.errors.length) { failed++; console.log(`  FAIL ${pr.id} (${result.seconds}s)\n    - ` + result.errors.join("\n    - ").replace(/\n/g, "\n      ")); }
      else if (!QUIET) console.log(`  ok   ${pr.id} (${result.seconds}s) ${result.total} tests${result.wrong && result.wrong.length ? ", " + result.wrong.length + " wrong versions verified" : ""}${result.stressPass ? ", stress ok" : ""}${result.trace ? ", trace " + result.trace.rows.length + " rows" : ""}${result.powershell ? ", PowerShell ok" : ""}`);
    }
  }
  await Promise.all(Array.from({ length: JOBS }, worker));
  console.log(`run-java: ${done - cached} run, ${cached} cached, ${skipped} skipped, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
main();
