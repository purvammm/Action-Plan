#!/usr/bin/env node
// verify.mjs · reruns every check behind the Projects bank and writes verify-report.md next to it.
//   node practice/banks/projects/verify.mjs
// 1. src/content/projects.js: the fields the Projects screen renders, module ids, unique ids, four
//    rubric levels, placeholders in the resume bullets, the course's text rules, the README templates
//    equal to the starters' README.md, and every starter file listed in `files` (and nothing else).
// 2. JdkFacts.java with JDK 21: the JDK behaviour the starters rely on.
// 3. Both starters with Maven 3.9 on JDK 21 (`mvn -q test`, then `mvn verify` for P1 and
//    `mvn package` for P2) and again on JDK 25 if it is installed. If Maven cannot download its
//    plugins, the sources are compiled with javac --release 21 and SmokeP1.java and the planner's
//    commands run instead (no JUnit then), and the report says so.
// 4. Planted bugs: each is applied to a copy of a starter, and the tests must fail.
// 5. The P2 commands on the full dataset (generate on JDK 21 and 25 must give the same files,
//    info, direct, time) and one run of the P1 benchmark.
// 6. The current JUnit release on Maven Central, if the network is reachable.
// Environment: JAVA21_HOME, JAVA25_HOME, MVN (the mvn launcher), M2_REPO (default .work/m2).
// Copies and builds go to .work/projects/verify/ (ignored by git); labs/ is only read.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const WORK = path.join(ROOT, ".work/projects/verify");
const M2 = process.env.M2_REPO || path.join(ROOT, ".work/m2");
const LABS = { p1: path.join(ROOT, "labs/projects/p1"), p2: path.join(ROOT, "labs/projects/p2") };
const out = [];                                   // the report, as Markdown lines
const failures = [];
const log = s => { console.log(s); };
const fail = s => { failures.push(s); console.log("FAILED: " + s); };
const fence = text => ["```", String(text).replace(/\s+$/, ""), "```"];

// ---------------------------------------------------------------- tools
function jdk(version) {
  const cands = [];
  const env = process.env[`JAVA${version}_HOME`];
  if (env) cands.push(env);
  const base = "/root/.local/share/mise/installs/java";
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base).sort()) if (new RegExp(`^(corretto-)?${version}(\\.|$)`).test(d)) cands.push(path.join(base, d));
  if (process.env.JAVA_HOME) cands.push(process.env.JAVA_HOME);
  for (const home of cands) {
    const java = path.join(home, "bin/java");
    if (!fs.existsSync(java)) continue;
    const r = spawnSync(java, ["-version"], { encoding: "utf8" });
    if (r.status === 0 && new RegExp(`version "${version}[."]`).test(r.stderr)) return { home, java, javac: path.join(home, "bin/javac"), version: r.stderr.split("\n")[0].trim() };
  }
  return null;
}
function maven() {
  if (process.env.MVN) return process.env.MVN;
  const base = "/root/.local/share/mise/installs/maven";
  if (fs.existsSync(base)) for (const v of fs.readdirSync(base).sort().reverse()) {
    const d = path.join(base, v);
    for (const sub of fs.readdirSync(d)) if (fs.existsSync(path.join(d, sub, "bin/mvn"))) return path.join(d, sub, "bin/mvn");
    if (fs.existsSync(path.join(d, "bin/mvn"))) return path.join(d, "bin/mvn");
  }
  return "mvn";
}
const J21 = jdk(21), J25 = jdk(25), MVN = maven();
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 256e6, timeout: 900_000, ...opts });
  return { status: r.status, out: (r.stdout || "") + (r.stderr || ""), stdout: r.stdout || "", error: r.error };
};
const mvn = (dir, args, j) => run(MVN, ["-B", "-ntp", `-Dmaven.repo.local=${M2}`, ...args], { cwd: dir, env: { ...process.env, JAVA_HOME: j.home } });
const testSummary = text => {
  const m = [...text.matchAll(/Tests run: (\d+), Failures: (\d+), Errors: (\d+), Skipped: (\d+)\s*$/gm)].pop();
  return m ? { run: +m[1], failures: +m[2], errors: +m[3], skipped: +m[4] } : null;
};
const failingTests = text => [...new Set([...text.matchAll(/^\[ERROR\]\s{3}(\w+\.\w+)/gm)].map(m => m[1]))];
const cannotDownload = text => /Could not (resolve|transfer)|Non-resolvable|UnknownHost|Connection refused|Network is unreachable/i.test(text);
function copyStarter(id, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(LABS[id], dest, { recursive: true, filter: s => !BUILD_OUTPUT.test(path.relative(LABS[id], s)) });
  return dest;
}
const BUILD_OUTPUT = /^(target|data|out)([\\/]|$)/;     // made by builds and by generate, at the top of a starter only
function walk(dir, base = dir) {
  const files = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name), rel = path.relative(base, p);
    if (BUILD_OUTPUT.test(rel)) continue;
    if (e.isDirectory()) files.push(...walk(p, base));
    else files.push(rel.split(path.sep).join("/"));
  }
  return files.sort();
}

out.push("# Projects bank: verification report", "",
  `Run on ${new Date().toISOString().slice(0, 10)} by \`node practice/banks/projects/verify.mjs\`.`, "",
  `- JDK 21: ${J21 ? J21.version : "not found"}`, `- JDK 25: ${J25 ? J25.version : "not found"}`,
  `- Maven: ${(run(MVN, ["-v"], { env: { ...process.env, JAVA_HOME: J21 && J21.home } }).out.split("\n")[0] || MVN).trim()}`, "");
if (!J21) { console.error("verify: JDK 21 not found (set JAVA21_HOME)"); process.exit(1); }

// ---------------------------------------------------------------- 1. the bank
const outline = await import(pathToFileURL(path.join(ROOT, "src/content/outline.js")).href);
const projects = (await import(pathToFileURL(path.join(ROOT, "src/content/projects.js")).href + "?t=" + Date.now())).default;
const moduleIds = new Set(outline.modules.map(m => m.id));
const order = new Map(outline.modules.map((m, i) => [m.id, i]));
const US = /\b(optimiz\w*|behavior\w*|analyz\w*|favor\w*|labeled|labeling|modeling|modeled|traveled|traveling|centered|catalog|colors?|colored|coloring|neighbor\w*|recognize\w*|realize\w*|minimize\w*|maximize\w*|initialize\w*|memoiz\w*|serializ\w*|normaliz\w*|summariz\w*|prioritiz\w*|organiz\w*|visualiz\w*|categoriz\w*|utiliz\w*|emphasiz\w*|generaliz\w*|finaliz\w*)\b/i;
const AI = /\b(delve|delves|delving|leverage[sd]?|leveraging|robust|landscape|pivotal|foster(?:s|ing)?|tapestry|seamless(?:ly)?|game-changer|unlock the power|in today's|it's worth noting|serves as|stands as)\b/i;
const PLACEHOLDER = /\b(TODO|TBD|FIXME|lorem ipsum|coming soon|placeholder text|XXX)\b/i;
const BAD_LT = /<(?!\/?(p|b|i|code|ul|ol|li|pre|table|tr|td|th|sup|sub|details|summary|a)\b)/;
const textIssues = (where, s, html) => {
  const t = String(s).replace(/<code>[\s\S]*?<\/code>/g, " ").replace(/<pre>[\s\S]*?<\/pre>/g, " ").replace(/<[^>]+>/g, " ");
  const issues = [];
  if (US.test(t)) issues.push(`American spelling "${t.match(US)[0]}"`);
  if (AI.test(t)) issues.push(`word to avoid "${t.match(AI)[0]}"`);
  if (PLACEHOLDER.test(s)) issues.push(`placeholder word "${s.match(PLACEHOLDER)[0]}"`);
  if (/—/.test(t)) issues.push("an em dash");
  if (/<script|javascript:|onerror=|onload=/i.test(s)) issues.push("a script or event handler");
  if (html && BAD_LT.test(s)) issues.push("an unescaped <");
  for (const i of issues) fail(`${where}: ${i}`);
};
let bankChecks = 0;
const bankLines = [];
const expectIds = ["p1", "p2", "p3", "p4"];
if (JSON.stringify(projects.map(p => p.id)) !== JSON.stringify(expectIds)) fail(`project ids are ${projects.map(p => p.id).join(", ")}, expected p1 to p4`);
for (const p of projects) {
  const w = "projects " + p.id;
  for (const k of ["title", "problem", "publish"]) if (typeof p[k] !== "string" || !p[k].trim()) fail(`${w}: missing ${k}`);
  for (const k of ["features", "stack", "milestones", "acceptance", "stretch", "rubric"]) if (!Array.isArray(p[k]) || !p[k].length) fail(`${w}: missing ${k}`);
  if (p.id === "p3" && p.generated !== "handbook") fail(`${w}: should be generated: "handbook"`);
  if (p.id === "p4" && p.generated !== "record") fail(`${w}: should be generated: "record"`);
  const ms = new Set(), acc = new Set();
  let last = -1;
  for (const m of p.milestones || []) {
    if (!moduleIds.has(m.module)) fail(`${w}: milestone ${m.id} has an unknown module ${m.module}`);
    if (ms.has(m.id)) fail(`${w}: duplicate milestone id ${m.id}`); ms.add(m.id);
    if (order.get(m.module) < last) fail(`${w}: milestone ${m.id} is out of module order`); last = order.get(m.module);
    textIssues(`${w} milestone ${m.id}`, m.text, true);
  }
  for (const a of p.acceptance || []) {
    if (acc.has(a.id)) fail(`${w}: duplicate acceptance id ${a.id}`); acc.add(a.id);
    if (/<[a-z]/i.test(a.text)) fail(`${w}: acceptance ${a.id} is shown as plain text, so it should not contain HTML`);
    textIssues(`${w} acceptance ${a.id}`, a.text, false);
  }
  for (const r of p.rubric || []) {
    if (!Array.isArray(r.levels) || r.levels.length !== 4) fail(`${w}: rubric "${r.criterion}" needs 4 levels`);
    textIssues(`${w} rubric ${r.criterion}`, [r.criterion, ...(r.levels || [])].join(" · "), true);
  }
  for (const b of p.resume || []) { if (!/\[[^\]]{1,40}\]/.test(b)) fail(`${w}: resume bullet without a [placeholder]: ${b}`); textIssues(`${w} resume`, b, false); }
  textIssues(`${w} problem`, p.problem, true); textIssues(`${w} publish`, p.publish, true);
  for (const [k, list] of [["features", p.features], ["stretch", p.stretch], ["stack", p.stack]]) for (const s of list || []) textIssues(`${w} ${k}`, s, true);
  if (p.readme) textIssues(`${w} readme`, p.readme.replace(/```[\s\S]*?```/g, " ").replace(/`[^`]*`/g, " "), false);
  if (LABS[p.id]) {
    const listed = (p.files || []).map(f => f.replace(`labs/projects/${p.id}/`, "")).sort();
    const onDisk = walk(LABS[p.id]);
    const missing = listed.filter(f => !onDisk.includes(f)), unlisted = onDisk.filter(f => !listed.includes(f));
    if (missing.length) fail(`${w}: listed but missing: ${missing.join(", ")}`);
    if (unlisted.length) fail(`${w}: starter files not listed in files: ${unlisted.join(", ")}`);
    if ((p.files || []).some(f => !f.startsWith(`labs/projects/${p.id}/`))) fail(`${w}: every file must be under labs/projects/${p.id}/`);
    if (p.readme !== fs.readFileSync(path.join(LABS[p.id], "README.md"), "utf8")) fail(`${w}: the README template differs from labs/projects/${p.id}/README.md`);
    if (!p.hours) fail(`${w}: missing hours`);
    bankLines.push(`- ${p.id}: ${listed.length} starter files listed, ${onDisk.length} on disk${missing.length || unlisted.length ? " (MISMATCH)" : ", the same set"}; README template ${p.readme === fs.readFileSync(path.join(LABS[p.id], "README.md"), "utf8") ? "equals" : "DIFFERS FROM"} the starter's README.md`);
  }
  bankChecks++;
}
out.push("## 1. The bank", "", `${bankChecks} projects checked: fields, module ids, ids, rubric levels, resume placeholders, text rules, files and README templates. ${failures.length ? failures.length + " problems: " + failures.join("; ") : "No problems."}`, "", ...bankLines, "");
log(`bank: ${bankChecks} projects checked, ${failures.length} problems`);

// ---------------------------------------------------------------- 2. JDK facts
{
  const r = run(J21.java, ["--source", "21", "JdkFacts.java"], { cwd: HERE });
  if (r.status !== 0) fail("JdkFacts.java: " + r.out.split("\n").filter(l => l.startsWith("FAILED")).join("; "));
  out.push("## 2. JDK facts (JdkFacts.java, JDK 21)", "", ...fence(r.out), "");
  log("jdk facts: " + (r.status === 0 ? "all hold" : "FAILED"));
}

// ---------------------------------------------------------------- 3. builds
const built = {};
let fallback = false;
for (const id of ["p1", "p2"]) {
  out.push(`## 3${id === "p1" ? "a" : "b"}. ${id === "p1" ? "P1 dsa-java" : "P2 route planner"}: Maven builds`, "");
  for (const j of [J21, J25].filter(Boolean)) {
    const dir = copyStarter(id, path.join(WORK, `${id}-jdk${j === J21 ? 21 : 25}`));
    const quick = mvn(dir, ["-q", "test"], j);
    if (quick.status !== 0 && cannotDownload(quick.out)) { fallback = true; out.push(`- ${j.version}: Maven could not download its plugins or JUnit (${quick.out.split("\n").find(l => cannotDownload(l)) || "no network"}); see the javac fallback below.`); break; }
    const full = mvn(dir, [id === "p1" ? "verify" : "package"], j);
    const s = testSummary(full.out);
    const ok = quick.status === 0 && full.status === 0 && s && s.failures === 0 && s.errors === 0;
    if (!ok) fail(`${id} on ${j.version}: mvn -q test exit ${quick.status}, mvn ${id === "p1" ? "verify" : "package"} exit ${full.status}; failing: ${failingTests(full.out).join(", ")}`);
    let coverage = "";
    if (id === "p1") {
      const csv = path.join(dir, "target/site/jacoco/jacoco.csv");
      if (fs.existsSync(csv)) coverage = "; line coverage " + fs.readFileSync(csv, "utf8").trim().split("\n").slice(1).map(l => { const c = l.split(","); return `${c[2]} ${c[8]}/${+c[7] + +c[8]}`; }).join(", ") + (/All coverage checks have been met/.test(full.out) ? "; the 90% check passed" : "; the 90% check FAILED");
    }
    out.push(`- ${j.version}: \`mvn -q test\` exit ${quick.status}; \`mvn ${id === "p1" ? "verify" : "package"}\` ${/BUILD SUCCESS/.test(full.out) ? "BUILD SUCCESS" : "BUILD FAILURE"}, ${s ? `${s.run} tests, ${s.failures} failures, ${s.errors} errors, ${s.skipped} skipped` : "no test summary"}${coverage}; compiler warnings: ${(full.out.match(/^\[WARNING\].*\.java/gm) || []).length}`);
    if (j === J21) built[id] = dir;
    log(`${id} ${j.version}: ${ok ? "ok" : "FAILED"}`);
  }
  out.push("");
}

// the fallback when Maven cannot download: javac --release 21 and small runners, no JUnit
if (fallback) {
  out.push("## 3c. Fallback without Maven: javac --release 21", "");
  const p1 = path.join(WORK, "p1-javac"); fs.rmSync(p1, { recursive: true, force: true }); fs.mkdirSync(p1, { recursive: true });
  let r = run(J21.javac, ["--release", "21", "-d", p1, path.join(LABS.p1, "src/main/java/dsajava/array/DynamicArray.java"), path.join(HERE, "SmokeP1.java")]);
  if (r.status === 0) r = run(J21.java, ["-cp", p1, "SmokeP1"]);
  if (r.status !== 0) fail("SmokeP1: " + r.out);
  out.push("P1, SmokeP1 (DynamicArray against ArrayList without JUnit):", "", ...fence(r.out), "");
  const p2 = path.join(WORK, "p2-javac"); fs.rmSync(p2, { recursive: true, force: true }); fs.mkdirSync(p2, { recursive: true });
  const srcs = walk(path.join(LABS.p2, "src/main/java")).map(f => path.join(LABS.p2, "src/main/java", f));
  r = run(J21.javac, ["--release", "21", "-d", path.join(p2, "classes"), ...srcs]);
  if (r.status !== 0) fail("P2 javac: " + r.out);
  built.p2classes = path.join(p2, "classes");
  out.push(`P2: javac --release 21 of ${srcs.length} source files: exit ${r.status}. The commands below run from these classes.`, "");
}

// ---------------------------------------------------------------- 4. planted bugs
const MUTANTS = [
  { p: "p1", id: "shrink-at-half", what: "remove() halves the array when it is half full", file: "src/main/java/dsajava/array/DynamicArray.java",
    find: "if (4 * size <= elements.length && elements.length > MIN_CAPACITY)", replace: "if (2 * size <= elements.length && elements.length > MIN_CAPACITY)" },
  { p: "p1", id: "insert-shift", what: "add(index, e) shifts one element too few", file: "src/main/java/dsajava/array/DynamicArray.java",
    find: "System.arraycopy(elements, index, elements, index + 1, size - index);", replace: "System.arraycopy(elements, index, elements, index + 1, size - index - 1);" },
  { p: "p1", id: "not-fail-fast", what: "the iterator no longer checks for changes", file: "src/main/java/dsajava/array/DynamicArray.java",
    find: "if (modCount != expectedModCount) throw new ConcurrentModificationException();", replace: "" },
  { p: "p1", id: "identity", what: "indexOf compares with == instead of equals", file: "src/main/java/dsajava/array/DynamicArray.java",
    find: "if (Objects.equals(o, elements[i])) return i;", replace: "if (o == elements[i]) return i;" },
  { p: "p2", id: "other-direction", what: "direct trains include trains that call at B before A", file: "src/main/java/railsaathi/planner/query/DirectTrains.java",
    find: "if (alight != null && alight > c.stop())", replace: "if (alight != null && alight != c.stop())" },
  { p: "p2", id: "no-tie-break", what: "the sort forgets the journey time", file: "src/main/java/railsaathi/planner/query/DirectTrains.java",
    find: "            .thenComparingInt(Option::minutes)\n", replace: "" },
  { p: "p2", id: "arrival-wraps", what: "the arrival time is taken modulo a day", file: "src/main/java/railsaathi/planner/query/DirectTrains.java",
    find: "public int arrivesAt() { return departsAt() + minutes(); }", replace: "public int arrivesAt() { return to().arrive() % 1440; }" },
  { p: "p2", id: "unseeded", what: "the generator ignores its seed", file: "src/main/java/railsaathi/planner/data/Generator.java",
    find: "this.rnd = new Random(seed);", replace: "this.rnd = new Random();" }
];
if (!fallback) {
  out.push("## 4. Planted bugs", "", "Each bug is applied to a fresh copy of the starter; `mvn -o test` must fail.", "", "| Starter | Bug | Result | Failing tests |", "|---|---|---|---|");
  for (const m of MUTANTS) {
    const dir = copyStarter(m.p, path.join(WORK, "mutant-" + m.id));
    const f = path.join(dir, m.file), src = fs.readFileSync(f, "utf8");
    if (src.split(m.find).length !== 2) { fail(`mutant ${m.id}: the text to replace does not occur exactly once`); continue; }
    fs.writeFileSync(f, src.replace(m.find, m.replace));
    let r = mvn(dir, ["-o", "test"], J21);
    if (r.status !== 0 && cannotDownload(r.out)) r = mvn(dir, ["test"], J21);
    const caught = r.status !== 0 && failingTests(r.out).length > 0;
    if (!caught) fail(`mutant ${m.id} (${m.what}) was not caught`);
    out.push(`| ${m.p.toUpperCase()} | ${m.what} | ${caught ? "caught" : "NOT CAUGHT"} | ${failingTests(r.out).join(", ") || "none"} |`);
    log(`mutant ${m.id}: ${caught ? "caught by " + failingTests(r.out).join(", ") : "NOT CAUGHT"}`);
  }
  out.push("");
}

// ---------------------------------------------------------------- 5. the planner on the full dataset, and the P1 benchmark
{
  const jar = built.p2 ? path.join(built.p2, "target/rail-saathi-planner.jar") : null;
  const cmd = (j, args) => run(j.java, jar ? ["-jar", jar, ...args] : ["-cp", built.p2classes, "railsaathi.planner.Main", ...args], { cwd: WORK });
  const data = "p2-data", data25 = "p2-data-jdk25";                       // relative to WORK, the working directory
  out.push("## 5. P2 on the full dataset", "");
  const g = cmd(J21, ["generate", "--out", data]);
  if (g.status !== 0) fail("P2 generate: " + g.out);
  const info = cmd(J21, ["info", "--data", data]);
  const tryLine = (info.out.match(/^Try: (direct \S+ \S+)/m) || [])[1];
  const d = tryLine ? cmd(J21, [...tryLine.split(" "), "--data", data]) : { status: 1, out: "no suggestion in info" };
  const t = cmd(J21, ["time", "--data", data]);
  for (const [name, r] of [["info", info], ["direct", d], ["time", t]]) if (r.status !== 0) fail(`P2 ${name}: ${r.out}`);
  const direct = d.out.split("\n");
  out.push("JDK 21:", "", ...fence([`$ generate`, g.out.trim(), `$ info`, info.out.trim(), `$ ${tryLine}`, ...direct.slice(0, 8), direct.length > 9 ? `(${direct.length - 9} more lines)` : "", `$ time`, t.out.trim()].filter(Boolean).join("\n")), "");
  if (J25) {
    const g25 = run(J25.java, jar ? ["-jar", jar, "generate", "--out", data25] : ["-cp", built.p2classes, "railsaathi.planner.Main", "generate", "--out", data25], { cwd: WORK });
    const a = path.join(WORK, data), b = path.join(WORK, data25);
    const same = g25.status === 0 && fs.readdirSync(a).length === 6 && fs.readdirSync(a).every(f => fs.readFileSync(path.join(a, f)).equals(fs.readFileSync(path.join(b, f))));
    if (!same) fail("P2: JDK 25 generated different files");
    out.push(`JDK 25: \`generate\` printed "${(g25.out.match(/Seed .*/) || [""])[0]}"; the six files are ${same ? "byte for byte the same as on JDK 21" : "DIFFERENT"}.`, "");
  }
  log("p2 full dataset: " + (t.out.match(/median[^,]*/) || ["?"])[0]);
  if (built.p1) {
    const b = run(J21.java, ["-cp", ["target/classes", "target/test-classes"].join(path.delimiter), "dsajava.bench.Bench"], { cwd: built.p1 });
    if (b.status !== 0) fail("P1 Bench: " + b.out);
    out.push("## 6. P1 benchmark, one run on JDK 21 (simple timing, not JMH)", "", ...fence(b.out), "");
  }
}

// ---------------------------------------------------------------- 6. JUnit on Maven Central
{
  let line = "not checked (no network)";
  try {
    const res = await fetch("https://repo.maven.apache.org/maven2/org/junit/junit-bom/maven-metadata.xml", { signal: AbortSignal.timeout(15_000) });
    const xml = await res.text();
    const versions = [...xml.matchAll(/<version>([^<]+)<\/version>/g)].map(m => m[1]).filter(v => /^\d+\.\d+\.\d+$/.test(v));
    const key = v => v.split(".").map(Number).reduce((a, x) => a * 1000 + x, 0);
    const latest = versions.sort((a, b) => key(a) - key(b)).pop();
    const pom = (fs.readFileSync(path.join(LABS.p1, "pom.xml"), "utf8").match(/<junit\.version>([^<]+)</) || [])[1];
    line = `the latest JUnit release on Maven Central is ${latest} (major version ${latest.split(".")[0]}); the starters use ${pom}`;
    if (latest.split(".")[0] !== String(pom).split(".")[0]) fail(`JUnit: a new major version ${latest} is out; the starters use ${pom}`);
  } catch (e) { line += ": " + e.message; }
  out.push("## 7. JUnit", "", `Checked now: ${line}.`, "");
  log("junit: " + line);
}

out.push("## Sources checked with the web tools on 2026-12-24", "",
  "- JUnit 6 is the current major version and 6.1.3 its current release (6.2.0-M1 is a milestone): https://repo.maven.apache.org/maven2/org/junit/junit-bom/maven-metadata.xml, https://docs.junit.org/current/release-notes/ (6.1.3 released on 7 August 2026) and https://docs.junit.org/current/user-guide/ (\"JUnit 6.1.3 = JUnit Platform + JUnit Jupiter + JUnit Vintage\").",
  "- JUnit 6 needs Maven Surefire or Failsafe 3.0.0 or newer, and the BOM aligns the JUnit versions: https://docs.junit.org/current/running-tests/build-support.html",
  "- Latest plugin releases, from each plugin's maven-metadata.xml under https://repo.maven.apache.org/maven2/: maven-surefire-plugin 3.7.0, maven-compiler-plugin 3.16.0 (4.0.0 is still in beta), maven-jar-plugin 3.5.1, maven-resources-plugin 3.5.0, maven-clean-plugin 3.5.0, jacoco-maven-plugin 0.8.16.",
  "- actions/checkout v7.0.1 and actions/setup-java v6.3.0 are the latest releases (https://github.com/actions/checkout/releases, https://github.com/actions/setup-java/releases); the setup-java README shows `distribution`, `java-version` and `cache: maven`.",
  "- GitHub's `ubuntu-latest` runner is Ubuntu 26.04, with Maven 3.9.15 and JDK 21 and 25 installed: https://github.com/actions/runner-images (images/ubuntu/Ubuntu2604-Readme.md).",
  "");
out.splice(1, 0, "", failures.length ? `**${failures.length} problems:** ${failures.join("; ")}` : "**Every check passed.**");
fs.writeFileSync(path.join(HERE, "verify-report.md"), out.join("\n"));
log(`verify: ${failures.length ? failures.length + " problems" : "every check passed"}; report in ${path.relative(ROOT, path.join(HERE, "verify-report.md"))}`);
process.exit(failures.length ? 1 : 0);
