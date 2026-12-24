#!/usr/bin/env node
// verify.mjs · reruns every check behind the "Reference and method" bank (src/content/reference.js
// and src/content/method.js): the JDK-source statements, the pitfalls, the timing experiments, the
// fast I/O templates, one compile error, and the harness instructions on the Java toolbox page
// (the downloaded method harness, the stress harness and the judge-style runner scripts, run the
// way the page tells the learner to run them). It also checks that every Java snippet and every
// recorded output quoted on the toolbox page appears in these programs and their real output.
// Usage: node practice/banks/reference/verify.mjs [--record] [--no-timing]
// Writes practice/banks/reference/verify-report.md; scratch files go to .work/refbank-verify/.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const WORK = path.join(ROOT, ".work/refbank-verify");
const RECORD = process.argv.includes("--record");
const NO_TIMING = process.argv.includes("--no-timing");

const base = "/root/.local/share/mise/installs/java";
const findJdk = re => { if (!fs.existsSync(base)) return null; for (const d of fs.readdirSync(base).sort()) if (re.test(d) && fs.existsSync(path.join(base, d, "bin/java"))) return path.join(base, d, "bin"); return null; };
const J21 = process.env.JAVA21_HOME ? path.join(process.env.JAVA21_HOME, "bin") : findJdk(/^(corretto-)?21\.\d+\.\d+/);
const J25 = findJdk(/^(corretto-)?25\.\d+\.\d+/), J17 = findJdk(/^(corretto-)?17\.\d+\.\d+/);
const JAVA = J21 ? path.join(J21, "java") : "java", JAVAC = J21 ? path.join(J21, "javac") : "javac";
const VERSION = (spawnSync(JAVA, ["-version"], { encoding: "utf8" }).stderr || "").split("\n")[0].trim();
const PS_HOME = path.join(ROOT, ".work/home");
const PS_ENV = Object.assign({}, process.env, { HOME: PS_HOME, XDG_DATA_HOME: path.join(PS_HOME, ".local/share"), XDG_CONFIG_HOME: path.join(PS_HOME, ".config"), XDG_CACHE_HOME: path.join(PS_HOME, ".cache"), POWERSHELL_TELEMETRY_OPTOUT: "1" });
const PWSH = ["pwsh", "/opt/microsoft/powershell/7/pwsh", path.join(ROOT, ".work/pwsh/pwsh")].find(p => spawnSync(p, ["-NoProfile", "-Command", "1"], { encoding: "utf8", env: PS_ENV }).status === 0) || null;
const ENV21 = Object.assign({}, process.env, { PATH: (J21 ? J21 + path.delimiter : "") + process.env.PATH });

const report = [`# Reference and method: verification report`, ``, `Run on ${new Date().toISOString().slice(0, 10)} with ${VERSION}${J25 ? ", JDK 25 at " + J25 : ""}${J17 ? ", JDK 17 at " + J17 : ""}${PWSH ? ", PowerShell " + (spawnSync(PWSH, ["-NoProfile", "-Command", "$PSVersionTable.PSVersion.ToString()"], { encoding: "utf8", env: PS_ENV }).stdout || "").trim() : ", no PowerShell"}.`, ``];
let failures = 0, known = 0;
const outputs = {};                                    // program → its real stable output, for the snippet check
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, Object.assign({ encoding: "utf8", timeout: 600_000, maxBuffer: 1 << 26 }, opts));
const both = r => (r.stdout || "") + (r.stderr || "");
function result(name, ok, detail, opts = {}) {
  const status = ok ? "ok" : opts.known ? "KNOWN ISSUE" : "FAILED";
  if (!ok) { if (opts.known) known++; else failures++; }
  console.log(`${status.padEnd(12)} ${name}`);
  report.push(`## ${name}`, ``, `Status: ${status}.${opts.note ? " " + opts.note : ""}`, ``, "```", String(detail || "").trimEnd() || "(no output)", "```", ``);
}
fs.rmSync(WORK, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });
fs.mkdirSync(path.join(HERE, "expected"), { recursive: true });

// ---------------------------------------------------------------- 1. programs with fixed output
const varying = line => /^\[(timing|varies)\]/.test(line);
const programs = [{ file: "JdkFacts.java" }, { file: "Pitfalls.java" }, { file: "CollectionTimings.java", timing: true }];
for (const p of programs) {
  if (p.timing && NO_TIMING) { console.log(`skipped      ${p.file} (--no-timing)`); continue; }
  const t0 = Date.now();
  const r = run(JAVA, ["--source", "21", p.file], { cwd: HERE });
  const out = both(r);
  const stable = out.split("\n").filter(l => l && !varying(l)).join("\n") + "\n";
  outputs[p.file] = out;
  const expFile = path.join(HERE, "expected", p.file.replace(/\.java$/, ".txt"));
  let ok = r.status === 0, note = "";
  if (ok && RECORD) { fs.writeFileSync(expFile, stable); note = "Expected output recorded."; }
  else if (ok) { ok = fs.existsSync(expFile) && fs.readFileSync(expFile, "utf8") === stable; if (!ok) note = "Output differs from " + path.relative(ROOT, expFile) + " (or it is missing: run with --record)."; }
  result(`java --source 21 ${p.file} (${((Date.now() - t0) / 1000).toFixed(1)} s)`, ok, out, { note });
}

// ---------------------------------------------------------------- 2. fast I/O templates
{
  const ioDir = path.join(HERE, "io"), tests = fs.readdirSync(path.join(ioDir, "tests")).filter(f => f.endsWith(".in")).sort();
  // A large input from a fixed seed: 10^6 counts (some negative) and 2*10^5 queries.
  let seed = 7n; const rnd = m => { seed = (seed * 6364136223846793005n + 1442695040888963407n) & ((1n << 64n) - 1n); return Number((seed >> 33n) % BigInt(m)); };
  const n = 1_000_000, q = 200_000, parts = [`${n} ${q}\n`];
  let line = [];
  for (let i = 0; i < n; i++) { line.push(rnd(2_000_000_001) - 1_000_000_000); if (line.length === 20) { parts.push(line.join(" ") + "\n"); line = []; } }
  if (line.length) parts.push(line.join(" ") + "\n");
  for (let k = 0; k < q; k++) { const a = 1 + rnd(n), b = 1 + rnd(n); parts.push(`${Math.min(a, b)} ${Math.max(a, b)}\n`); }
  const bigIn = path.join(WORK, "big.in");
  fs.writeFileSync(bigIn, parts.join(""));
  const bigOut = {};
  for (const t of ["tokenizer", "bytes"]) {
    const dir = path.join(ioDir, t), cls = path.join(WORK, "io-" + t);
    fs.mkdirSync(cls, { recursive: true });
    const c = run(JAVAC, ["--release", "21", "-Xlint:all", "-d", cls, "Main.java"], { cwd: dir });
    const lines = [`javac --release 21 -Xlint:all ${t}/Main.java: ${c.status === 0 ? "compiles" + (both(c).trim() ? " with: " + both(c).trim() : " with no warnings") : "FAILED\n" + both(c)}`];
    let ok = c.status === 0;
    for (const f of tests) {
      const r = run(JAVA, ["--source", "21", "Main.java"], { cwd: dir, input: fs.readFileSync(path.join(ioDir, "tests", f)) });
      const exp = fs.readFileSync(path.join(ioDir, "tests", f.replace(/\.in$/, ".out")), "utf8");
      const same = r.status === 0 && r.stdout === exp;
      ok = ok && same;
      lines.push(`${same ? "pass" : "FAIL"} ${f}${same ? "" : "\n  expected: " + JSON.stringify(exp) + "\n  actual:   " + JSON.stringify(both(r))}`);
    }
    const t0 = Date.now();
    const r = run(JAVA, ["-cp", cls, "Main"], { input: fs.readFileSync(bigIn) });
    bigOut[t] = r.stdout;
    lines.push(`[timing] ${n} counts and ${q} queries (${(fs.statSync(bigIn).size / 1e6).toFixed(1)} MB): ${Date.now() - t0} ms including JVM start, exit ${r.status}`);
    ok = ok && r.status === 0;
    result(`fast I/O template io/${t}/Main.java on ${tests.length} test inputs and one large input`, ok, lines.join("\n"));
  }
  const agree = bigOut.tokenizer && bigOut.tokenizer === bigOut.bytes && bigOut.tokenizer.split("\n").length === q + 1;
  result("both fast I/O templates print the same 200 000 answers for the large input", agree, `answers: ${bigOut.tokenizer ? bigOut.tokenizer.split("\n").length - 1 : 0}; identical: ${bigOut.tokenizer === bigOut.bytes}`);
}

// ---------------------------------------------------------------- 3. a compile error the toolbox quotes
{
  const r = run(JAVAC, ["--release", "21", "-d", path.join(WORK, "ce"), "SortIntDescending.java"], { cwd: path.join(HERE, "compile-errors") });
  const msg = both(r);
  result("javac --release 21 compile-errors/SortIntDescending.java must fail", r.status !== 0 && msg.includes("no suitable method found for sort(int[],Comparator<Object>)"), msg);
  outputs["compile-errors"] = msg;
}

// ---------------------------------------------------------------- 4. the harness instructions
// The files a learner downloads: the method harness and stress harness of LeetCode 1 (the M1 lab
// folder holds exactly what the problem page generates) and the judge-style package of CSES 1068.
const LAB_M = path.join(ROOT, "labs/m01/P0001"), LAB_J = path.join(ROOT, "labs/m02/CSES1068");
const solBody = (() => {
  const src = fs.readFileSync(path.join(ROOT, "practice/solutions/P0001/Solution.java"), "utf8");
  return src.split("\n").filter(l => !/^\s*import\s/.test(l) && !l.includes("// @trace")).join("\n").trim() + "\n";
})();
const withSolution = (file, body) => {
  const src = fs.readFileSync(file, "utf8");
  const marker = src.includes("// ===================================== your solution") ? src.indexOf("// ===================================== your solution") : src.lastIndexOf("// Your code.");
  const start = src.indexOf("class Solution {", marker);
  const brute = src.indexOf("// ===================================== brute force", start);
  return src.slice(0, start) + body + (brute >= 0 ? "\n\n" + src.slice(brute) : "");
};
const resultLine = out => (out.match(/^RESULT .*$/m) || [""])[0];
if (!fs.existsSync(path.join(LAB_M, "P0001.java")) || !fs.existsSync(path.join(LAB_J, "run-tests.sh"))) {
  result("harness files present (labs/m01/P0001, labs/m02/CSES1068: run node tools/build.mjs first)", false, "missing");
} else {
  const dir = n => { const d = path.join(WORK, n); fs.mkdirSync(d, { recursive: true }); return d; };
  // 4a. the downloaded harness as it is: the stub fails every test, and the RESULT line says so
  const stub = dir("method-stub");
  fs.copyFileSync(path.join(LAB_M, "P0001.java"), path.join(stub, "P0001.java"));
  let r = run(JAVA, ["--source", "21", "P0001.java"], { cwd: stub });
  outputs["harness-stub"] = both(r);
  result("java --source 21 P0001.java with the stub: every test fails and the RESULT line has only 0s", /^RESULT P0001 \S+ 0\/\d+ 0+ \S+$/m.test(r.stdout), both(r).split("\n").slice(0, 8).join("\n") + "\n…\n" + both(r).split("\n").slice(-4).join("\n"));
  // 4b. the reference class pasted in place of the stub (without its import line)
  const good = dir("method-pass");
  fs.writeFileSync(path.join(good, "P0001.java"), withSolution(path.join(LAB_M, "P0001.java"), solBody));
  r = run(JAVA, ["--source", "21", "P0001.java"], { cwd: good });
  const passLine = resultLine(r.stdout);
  outputs["harness-pass"] = both(r);
  result("java --source 21 P0001.java with a correct Solution: all tests pass", /^RESULT P0001 \S+ (\d+)\/\1 1+ \S+$/.test(passLine) && r.stdout.includes("All tests passed."), both(r).split("\n").slice(0, 6).join("\n") + "\n…\n" + both(r).split("\n").slice(-4).join("\n"));
  r = run(JAVA, ["-DlimitFactor=2", "--source", "21", "P0001.java"], { cwd: good });
  result("java -DlimitFactor=2 --source 21 P0001.java prints the same RESULT line", resultLine(r.stdout) === passLine, resultLine(r.stdout));
  if (J25) { r = run(path.join(J25, "java"), ["--source", "21", "P0001.java"], { cwd: good }); result("JDK 25: java --source 21 P0001.java prints the same RESULT line", resultLine(r.stdout) === passLine, (both(r).split("\n")[1] || "") + "\n" + resultLine(r.stdout)); }
  if (J17) { r = run(path.join(J17, "java"), ["--source", "21", "P0001.java"], { cwd: good }); outputs["jdk17"] = both(r); result("JDK 17: java --source 21 is refused", both(r).includes("error: invalid value for --source option: 21"), both(r)); }
  r = run(JAVA, ["P0001"], { cwd: good });
  outputs["no-extension"] = both(r);
  result("java P0001 (no .java) does not find the class", both(r).includes("Could not find or load main class P0001"), both(r));
  const renamed = dir("method-renamed");
  fs.copyFileSync(path.join(good, "P0001.java"), path.join(renamed, "P0001 (1).java"));
  r = run(JAVA, ["--source", "21", "P0001 (1).java"], { cwd: renamed });
  result("a browser-renamed copy, java --source 21 \"P0001 (1).java\", still runs", resultLine(r.stdout) === passLine, resultLine(r.stdout));
  const imports = dir("method-imports");
  fs.writeFileSync(path.join(imports, "P0001.java"), withSolution(path.join(LAB_M, "P0001.java"), "import java.util.*;\n\n" + solBody));
  r = run(JAVA, ["--source", "21", "P0001.java"], { cwd: imports });
  outputs["pasted-import"] = both(r);
  result("a Solution pasted together with its import line does not compile", both(r).includes("error: class, interface, enum, or record expected") && both(r).includes("error: compilation failed"), both(r));
  // 4c. the stress harness: a correct class passes; a planted bug (insert before query) is caught and reproduced
  const sg = dir("stress-pass"), sb = dir("stress-bug");
  fs.writeFileSync(path.join(sg, "StressP0001.java"), withSolution(path.join(LAB_M, "StressP0001.java"), solBody));
  r = run(JAVA, ["--source", "21", "StressP0001.java", "7", "400"], { cwd: sg });
  result("java --source 21 StressP0001.java 7 400 with a correct Solution", r.stdout.includes("STRESS PASS P0001 400 seed 7"), both(r));
  const bug = solBody.replace("Integer j = seen.get(need);", "seen.put(nums[i], i);\n            Integer j = seen.get(need);");
  fs.writeFileSync(path.join(sb, "StressP0001.java"), withSolution(path.join(LAB_M, "StressP0001.java"), bug));
  r = run(JAVA, ["--source", "21", "StressP0001.java", "7", "400"], { cwd: sb });
  outputs["stress-fail"] = both(r);
  const m = r.stdout.match(/STRESS FAIL P0001 trial (\d+) seed 7/);
  let again = "";
  if (m) { const r2 = run(JAVA, ["--source", "21", "StressP0001.java", "7", m[1]], { cwd: sb }); again = both(r2); }
  result("the stress harness catches a planted bug and its \"Reproduce it with\" command fails on the same trial", bug !== solBody && !!m && r.stdout.includes(`Reproduce it with:  java --source 21 StressP0001.java 7 ${m[1]}`) && again.includes(`STRESS FAIL P0001 trial ${m[1]} seed 7`), both(r) + (again ? "\n--- rerun ---\n" + again : ""));
  // 4d. the judge-style runner scripts
  const copyDir = (from, to) => { fs.cpSync(from, to, { recursive: true }); fs.rmSync(path.join(to, "build"), { recursive: true, force: true }); fs.rmSync(path.join(to, "out"), { recursive: true, force: true }); return to; };
  const judgeRef = fs.readFileSync(path.join(ROOT, "practice/solutions/CSES1068/Main.java"), "utf8");
  const jStub = copyDir(LAB_J, path.join(WORK, "judge-stub")), jRef = copyDir(LAB_J, path.join(WORK, "judge-ref")), jTle = copyDir(LAB_J, path.join(WORK, "judge-tle"));
  fs.writeFileSync(path.join(jRef, "Main.java"), judgeRef);
  fs.writeFileSync(path.join(jTle, "Main.java"), "public class Main {\n    public static void main(String[] args) { long x = 0; while (true) x++; }\n}\n");
  r = run("bash", ["run-tests.sh"], { cwd: jStub, env: ENV21 });
  result("bash run-tests.sh with the stub Main.java", /^RESULT CSES1068 \S+ 0\/\d+ 0+ \S+$/m.test(r.stdout), both(r).split("\n").slice(-6).join("\n"));
  r = run("bash", ["run-tests.sh"], { cwd: jRef, env: ENV21 });
  const judgeLine = resultLine(r.stdout);
  outputs["judge-pass"] = both(r);
  result("bash run-tests.sh with a correct Main.java", /^RESULT CSES1068 \S+ (\d+)\/\1 1+ \S+$/.test(judgeLine), both(r));
  r = run("bash", ["run-tests.sh"], { cwd: jRef, env: Object.assign({}, ENV21, { LIMIT: "5" }) });
  result("LIMIT=5 bash run-tests.sh", resultLine(r.stdout) === judgeLine, resultLine(r.stdout));
  r = run("bash", ["run-tests.sh"], { cwd: jTle, env: Object.assign({}, ENV21, { LIMIT: "1" }) });
  outputs["judge-tle"] = both(r);
  result("LIMIT=1 bash run-tests.sh with an endless loop: TLE", /^TLE\s+01/m.test(r.stdout) && r.stdout.includes("stopped after 1 s (time limit)"), both(r).split("\n").slice(0, 4).join("\n"));
  // macOS: no timeout command and a BSD date without %N. Imitate it with a PATH that has neither.
  const mac = path.join(WORK, "macos-bin");
  fs.mkdirSync(mac, { recursive: true });
  for (const c of ["grep", "perl", "mkdir", "cat", "head", "basename", "dirname", "sleep", "env", "ls", "rm"]) { const w = spawnSync("bash", ["-c", "command -v " + c], { encoding: "utf8" }).stdout.trim(); if (w) fs.symlinkSync(w, path.join(mac, c)); }
  for (const c of ["java", "javac"]) fs.symlinkSync(path.join(J21 || "", c), path.join(mac, c));
  fs.writeFileSync(path.join(mac, "date"), '#!/bin/bash\nif [ "$1" = "+%s%3N" ]; then echo "$(/usr/bin/date +%s)3N"; else exec /usr/bin/date "$@"; fi\n', { mode: 0o755 });
  const jMac = copyDir(jRef, path.join(WORK, "judge-macos"));
  r = run("/bin/bash", ["run-tests.sh"], { cwd: jMac, env: Object.assign({}, process.env, { PATH: mac }) });
  outputs["judge-macos"] = both(r);
  result("bash run-tests.sh without timeout or gtimeout (as on a Mac without coreutils)", resultLine(r.stdout) === judgeLine, both(r).split("\n").slice(0, 6).join("\n") + "\n…\n" + both(r).split("\n").slice(-3).join("\n"),
    { known: true, note: "When the script falls back to its own watchdog, it starts java in the background, and bash gives a background job an empty standard input, so Main reads null. Reported to the lead with the fix (\"$@\" <&0 & in run_limited of practice/harness/run-tests.sh.tpl). The toolbox tells Mac users to install coreutils, which provides gtimeout." });
  const jMac2 = copyDir(jRef, path.join(WORK, "judge-macos-gtimeout"));
  const gt = spawnSync("bash", ["-c", "command -v timeout"], { encoding: "utf8" }).stdout.trim();
  if (gt) { fs.symlinkSync(gt, path.join(mac, "gtimeout")); r = run("/bin/bash", ["run-tests.sh"], { cwd: jMac2, env: Object.assign({}, process.env, { PATH: mac }) }); result("the same with gtimeout on the PATH (Homebrew coreutils) and a BSD-style date", resultLine(r.stdout) === judgeLine, both(r).split("\n").slice(-3).join("\n")); fs.unlinkSync(path.join(mac, "gtimeout")); }
  if (PWSH) {
    const jPs = copyDir(jRef, path.join(WORK, "judge-pwsh"));
    r = run(PWSH, ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "run-tests.ps1"], { cwd: jPs, env: Object.assign({}, PS_ENV, { PATH: ENV21.PATH }) });
    outputs["judge-pwsh"] = both(r);
    result("PowerShell 7: -ExecutionPolicy Bypass -File run-tests.ps1 with a correct Main.java", resultLine(r.stdout) === judgeLine, both(r).split("\n").slice(-4).join("\n"));
    r = run(PWSH, ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "run-tests.ps1", "-Limit", "1"], { cwd: copyDir(jTle, path.join(WORK, "judge-pwsh-tle")), env: Object.assign({}, PS_ENV, { PATH: ENV21.PATH }) });
    result("PowerShell 7: run-tests.ps1 -Limit 1 with an endless loop: TLE", /^TLE\s+01/m.test(r.stdout), both(r).split("\n").slice(0, 3).join("\n"));
  }
}

// ---------------------------------------------------------------- 5. three more facts the pages state
{
  // java -Xss512m enlarges the main thread's stack in source-file mode (pitfall 22, the command list)
  const r = run(JAVA, ["-Xss512m", "--source", "21", "Pitfalls.java", "22"], { cwd: HERE });
  result("java -Xss512m --source 21 Pitfalls.java 22: the main thread now survives 10^6 nested calls", r.status === 0 && /^1000000$/m.test(r.stdout) && !r.stdout.includes("main thread: StackOverflowError"), both(r));
  // boxing compiles to Integer.valueOf, the method whose cache decides == (pitfall 1)
  const cls = path.join(WORK, "javap");
  const c = run(JAVAC, ["--release", "21", "-d", cls, "Pitfalls.java"], { cwd: HERE });
  const j = run(path.join(path.dirname(JAVAC), "javap"), ["-c", "-p", "-cp", cls, "Pitfalls"]);
  result("javap -c Pitfalls: map.put(key, 127) boxes with Integer.valueOf", c.status === 0 && /invokestatic\s+#\d+\s+\/\/ Method java\/lang\/Integer\.valueOf:\(I\)Ljava\/lang\/Integer;/.test(j.stdout || ""), ((j.stdout || "").match(/.*Integer\.valueOf.*/g) || []).slice(0, 3).join("\n"));
  // the retry schedule on the When stuck page is the one the app uses
  const method = await import(pathToFileURL(path.join(ROOT, "src/content/method.js")).href + "?t=" + Date.now());
  const src = fs.readFileSync(path.join(ROOT, "src/app/plan/retries.js"), "utf8");
  const body = (src.match(/const RULES = (\{[\s\S]*?\n  \});/) || [])[1] || "";
  const app = body ? Function('"use strict"; return (' + body + ");")() : null;
  result("the retry table on the When stuck page matches RULES in src/app/plan/retries.js", !!app && JSON.stringify(app) === JSON.stringify(method.RETRY_RULES), "app:  " + JSON.stringify(app) + "\npage: " + JSON.stringify(method.RETRY_RULES));
}

// ---------------------------------------------------------------- 6. what the toolbox quotes
// Every <pre><code> block on the toolbox page must be either a few lines of these programs (a
// snippet) or a recorded output (class="language-text"), and every output block must appear in a
// real output above. Blocks marked data-shell are commands, checked by eye.
{
  const ref = (await import(pathToFileURL(path.join(ROOT, "src/content/reference.js")).href + "?t=" + Date.now())).default;
  const decode = s => s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  const java = ["Pitfalls.java", "CollectionTimings.java", "io/tokenizer/Main.java", "io/bytes/Main.java", "compile-errors/SortIntDescending.java"].map(f => fs.readFileSync(path.join(HERE, f), "utf8")).join("\n");
  const norm = s => s.split("\n").map(l => l.trim()).filter(Boolean);
  const javaLines = new Set(norm(java));
  const ioTests = path.join(HERE, "io/tests");
  const testFiles = fs.readdirSync(ioTests).map(f => fs.readFileSync(path.join(ioTests, f), "utf8")).join("\n");
  const allOut = Object.values(outputs).join("\n") + "\n" + testFiles;
  const outLines = new Set(norm(allOut));
  const problems = [];
  let blocks = 0;
  for (const sec of [...(ref.toolbox || []), ...(ref.cheatsheets || [])]) {
    for (const m of String(sec.html || "").matchAll(/<pre><code( class="language-([a-z]+)")?>([\s\S]*?)<\/code><\/pre>/g)) {
      const lang = m[2] || "java", body = decode(m[3]);
      if (["bash", "sh", "shell", "powershell", "ps1"].includes(lang)) continue;
      blocks++;
      const lines = norm(body).filter(l => !/^…$/.test(l));
      const pool = lang === "text" ? outLines : javaLines;
      for (const l of lines) if (!pool.has(l)) problems.push(`${sec.id}: ${lang === "text" ? "output" : "code"} line not found in a real ${lang === "text" ? "run" : "program"}: ${l}`);
    }
  }
  result(`every code and output block on the toolbox page and the cheat sheets comes from these programs and their runs (${blocks} blocks)`, problems.length === 0, problems.join("\n") || "all lines found");
}

fs.writeFileSync(path.join(HERE, "verify-report.md"), report.join("\n") + "\n");
console.log(failures ? `${failures} check(s) failed${known ? `, ${known} known issue(s)` : ""}` : `all checks passed${known ? `, apart from ${known} known issue(s) reported to the lead` : ""}${RECORD ? " (expected outputs recorded)" : ""}`);
process.exit(failures ? 1 : 0);
