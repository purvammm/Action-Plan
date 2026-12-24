#!/usr/bin/env node
// verify.mjs · reruns every check behind the "Questions A" bank (src/content/questions/internals.js
// and java.js) with JDK 21:
//   - SourceFacts.java: each JDK-source claim, against the running JDK's src.zip;
//   - the programs below, whose stable output lines must equal expected/<Program>.txt (lines that
//     start with [timing] or [varies] change from run to run, so they are reported, not compared);
//   - the files in compile-errors/, which must fail (or, for RawArrayOfLists, pass) with the
//     javac messages the questions quote;
//   - the bytecode of Recursion.sumTail, which must still contain its recursive invokestatic.
// Usage: node practice/banks/questions/verify.mjs [--record]
// The report goes to practice/banks/questions/verify-report.md; compiled classes to .work/questions-a/.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const WORK = path.join(ROOT, ".work/questions-a/verify");
const RECORD = process.argv.includes("--record");

const base = "/root/.local/share/mise/installs/java";
let JBIN = process.env.JAVA21_HOME ? path.join(process.env.JAVA21_HOME, "bin") : null;
if (!JBIN && fs.existsSync(base)) for (const d of fs.readdirSync(base).sort()) if (/^(corretto-)?21\.\d/.test(d) && fs.existsSync(path.join(base, d, "bin/java"))) JBIN = path.join(base, d, "bin");
let JBIN25 = null;
if (fs.existsSync(base)) for (const d of fs.readdirSync(base).sort()) if (/^(corretto-)?25\.\d/.test(d) && fs.existsSync(path.join(base, d, "bin/java"))) JBIN25 = path.join(base, d, "bin");
const JAVA = JBIN ? path.join(JBIN, "java") : "java", JAVAC = JBIN ? path.join(JBIN, "javac") : "javac", JAVAP = JBIN ? path.join(JBIN, "javap") : "javap";
const VERSION = (spawnSync(JAVA, ["-version"], { encoding: "utf8" }).stderr || "").split("\n")[0].trim();
const OPENS = ["--add-opens", "java.base/java.util=ALL-UNNAMED"];

const programs = [
  { file: "SourceFacts.java" },
  { file: "HashMapInternals.java", flags: OPENS },
  { file: "CollectionMemory.java" },
  { file: "ArrayGrowth.java", flags: OPENS },
  { file: "DequesAndLists.java" },
  { file: "HeapInternals.java" },
  { file: "SortInternals.java" },
  { file: "TreeStructures.java", flags: OPENS },
  { file: "UnionFindCosts.java" },
  { file: "Caches.java" },
  { file: "TriesAndRanges.java" },
  { file: "GraphMemory.java" },
  { file: "KeyEncoding.java" },
  { file: "NumbersThatBite.java" },
  { file: "BoxingTraps.java" },
  { file: "BoxingTraps.java", flags: ["-XX:AutoBoxCacheMax=1000"], expect: "BoxingTraps.cache1000.txt" },
  { file: "CollectionTraps.java" },
  { file: "StringsAndIo.java" },
  { file: "Recursion.java" },
  { file: "Recursion.java", flags: ["-Xint"], expect: "Recursion.xint.txt" },
  { file: "Recursion.java", flags: ["-Xss512m"], expect: "Recursion.xss512m.txt" },
  { file: "BinarySearchLoops.java" }
];
const compileChecks = [
  { file: "SortIntDescending.java", fails: true, message: "no suitable method found for sort(int[],Comparator<Object>)" },
  { file: "GenericArray.java", fails: true, message: "error: generic array creation" },
  { file: "CharPlusOne.java", fails: true, message: "incompatible types: possible lossy conversion from int to char" },
  { file: "RawArrayOfLists.java", fails: false, message: "uses unchecked or unsafe operations", output: "[[2], [], [0]] [[2], [], []]" },
  { file: "SequencedMethods.java", release: "17", fails: true, message: "error: cannot find symbol" },
  { file: "SequencedMethods.java", fails: false, message: "", output: "Delhi Bhopal [Bhopal, Agra, Delhi]" },
  { file: "SwitchPatterns.java", release: "17", fails: true, message: "patterns in switch statements are not supported in -source 17" },
  { file: "SwitchPatterns.java", fails: false, message: "", output: "B2/34 WL4 (likely) WL31" }
];

const varying = line => /^\[(timing|varies)\]/.test(line);
const report = [`# Questions A: verification report`, ``, `Run on ${new Date().toISOString().slice(0, 10)} with ${VERSION}.`, ``];
let failures = 0;
fs.mkdirSync(path.join(HERE, "expected"), { recursive: true });
fs.mkdirSync(WORK, { recursive: true });

for (const p of programs) {
  const args = [...(p.flags || []), "--source", "21", p.file];
  const t0 = Date.now();
  const r = spawnSync(JAVA, args, { cwd: HERE, encoding: "utf8", timeout: 600_000, maxBuffer: 1 << 26 });
  const out = (r.stdout || "") + (r.stderr ? r.stderr : "");
  const stable = out.split("\n").filter(l => l && !varying(l)).join("\n") + "\n";
  const expFile = path.join(HERE, "expected", p.expect || p.file.replace(/\.java$/, ".txt"));
  let status;
  if (r.status !== 0) status = `FAILED (exit ${r.status})`;
  else if (RECORD) { fs.writeFileSync(expFile, stable); status = "recorded"; }
  else if (!fs.existsSync(expFile)) status = "FAILED (no expected output; run with --record)";
  else status = fs.readFileSync(expFile, "utf8") === stable ? "ok" : "FAILED (output differs from " + path.relative(ROOT, expFile) + ")";
  if (status.startsWith("FAILED")) failures++;
  const cmd = `java ${args.join(" ")}`;
  console.log(`${status.padEnd(10)} ${cmd}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  report.push(`## ${cmd}`, ``, `Status: ${status}.`, ``, "```", out.trimEnd(), "```", ``);
}

for (const c of compileChecks) {
  const rel = c.release || "21";
  const r = spawnSync(JAVAC, ["--release", rel, "-d", WORK, c.file], { cwd: path.join(HERE, "compile-errors"), encoding: "utf8" });
  const msg = (r.stdout || "") + (r.stderr || "");
  let ok = (r.status !== 0) === c.fails && msg.includes(c.message), run = "";
  if (ok && !c.fails) {
    const x = spawnSync(JAVA, ["-cp", WORK, c.file.replace(/\.java$/, "")], { encoding: "utf8" });
    run = (x.stdout || "").trim();
    ok = run === c.output;
  }
  if (!ok) failures++;
  console.log(`${(ok ? "ok" : "FAILED").padEnd(10)} javac --release ${rel} compile-errors/${c.file} (${c.fails ? "must fail" : "must compile"})`);
  report.push(`## javac --release ${rel} compile-errors/${c.file}`, ``, `Expected: ${c.fails ? "a compile error" : "success"}${c.message ? ` mentioning "${c.message}"` : ""}. Status: ${ok ? "ok" : "FAILED"}.`, ``, "```", (msg.trimEnd() || "(no compiler messages)") + (run ? "\n(run) " + run : ""), "```", ``);
}

{
  const dir = path.join(HERE, "compile-errors");
  const r21 = spawnSync(JAVA, ["--source", "21", "Java25Compact.java"], { cwd: dir, encoding: "utf8" });
  const msg21 = (r21.stdout || "") + (r21.stderr || "");
  let ok = r21.status !== 0 && msg21.includes("unnamed classes are a preview feature");
  let msg25 = "(no JDK 25 found; only the JDK 21 half was checked)";
  if (JBIN25) {
    const r25 = spawnSync(path.join(JBIN25, "java"), ["Java25Compact.java"], { cwd: dir, encoding: "utf8" });
    msg25 = ((r25.stdout || "") + (r25.stderr || "")).trim();
    ok = ok && r25.status === 0 && msg25 === "compact source file, instance main, IO.println: 3";
  }
  if (!ok) failures++;
  console.log(`${(ok ? "ok" : "FAILED").padEnd(10)} compile-errors/Java25Compact.java: rejected by JDK 21${JBIN25 ? ", run by JDK 25" : ""}`);
  report.push(`## compile-errors/Java25Compact.java`, ``, `Status: ${ok ? "ok" : "FAILED"}. JDK 21 (java --source 21) must reject it; JDK 25 (java Java25Compact.java) must run it.`, ``, "```", "JDK 21: " + msg21.trim(), "JDK 25: " + msg25, "```", ``);
}

{
  const r = spawnSync(JAVAC, ["--release", "21", "-d", WORK, "Recursion.java"], { cwd: HERE, encoding: "utf8" });
  const j = spawnSync(JAVAP, ["-c", "-p", "-cp", WORK, "Recursion"], { encoding: "utf8" });
  const body = ((j.stdout || "").split("static long sumTail(long, long);")[1] || "").split("\n\n")[0];
  const ok = r.status === 0 && /invokestatic\s+#\d+\s+\/\/ Method sumTail:\(JJ\)J\s+\d+: lreturn/.test(body);
  if (!ok) failures++;
  console.log(`${(ok ? "ok" : "FAILED").padEnd(10)} javap -c -p Recursion: sumTail still calls itself with invokestatic`);
  report.push(`## javap -c -p Recursion (sumTail)`, ``, `Status: ${ok ? "ok" : "FAILED"}: javac keeps the tail call as an invokestatic followed by lreturn.`, ``, "```", "static long sumTail(long, long);" + body.trimEnd(), "```", ``);
}

{
  // History of the primitive sort: JDK 11 samples five fixed positions and has no heapsort fallback;
  // JDK 17 has the fallback (JDK-8226297). Checked only when those JDKs are installed.
  const zips = {};
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base).sort()) for (const v of ["11", "17"]) if (new RegExp("^(corretto-)?" + v + "\\.\\d").test(d) && fs.existsSync(path.join(base, d, "lib/src.zip"))) zips[v] = path.join(base, d, "lib/src.zip");
  const src = v => zips[v] ? spawnSync("unzip", ["-p", zips[v], "java.base/java/util/DualPivotQuicksort.java"], { encoding: "utf8", maxBuffer: 1 << 24 }).stdout || "" : null;
  const s11 = src("11"), s17 = src("17");
  const lines = [];
  let ok = true;
  if (s11 != null) { const good = s11.includes("Sort five evenly spaced elements around (and including) the") && !s11.includes("heapSort(") && s11.includes("on many data sets"); ok = ok && good; lines.push(`JDK 11 (${zips["11"]}): five evenly spaced samples, no heapSort, "many data sets": ${good}`); }
  if (s17 != null) { const good = s17.includes("heapSort(a, low, high);") && s17.includes("on all data sets"); ok = ok && good; lines.push(`JDK 17 (${zips["17"]}): heapSort fallback and "all data sets": ${good}`); }
  if (!lines.length) lines.push("no JDK 11 or 17 sources found; skipped");
  if (!ok) failures++;
  console.log(`${(ok ? "ok" : "FAILED").padEnd(10)} DualPivotQuicksort history: ${lines.length} JDK source(s) compared`);
  report.push(`## DualPivotQuicksort in older JDK sources`, ``, `Status: ${ok ? "ok" : "FAILED"}.`, ``, "```", ...lines, "```", ``);
}
{
  // Autoboxing compiles to Integer.valueOf, the method whose cache decides ==.
  const r = spawnSync(JAVAC, ["--release", "21", "-d", WORK, "BoxingTraps.java"], { cwd: HERE, encoding: "utf8" });
  const j = spawnSync(JAVAP, ["-c", "-p", "-cp", WORK, "BoxingTraps"], { encoding: "utf8" });
  const ok = r.status === 0 && /invokestatic\s+#\d+\s+\/\/ Method java\/lang\/Integer\.valueOf:\(I\)Ljava\/lang\/Integer;/.test(j.stdout || "");
  if (!ok) failures++;
  console.log(`${(ok ? "ok" : "FAILED").padEnd(10)} javap -c BoxingTraps: autoboxing calls Integer.valueOf`);
  report.push(`## javap -c -p BoxingTraps`, ``, `Status: ${ok ? "ok" : "FAILED"}: \`Integer a = 1000\` compiles to a call of Integer.valueOf(int).`, ``);
}
{
  // JVM defaults behind the memory and stack-depth figures.
  const flags = x => (spawnSync(JAVA, [...x, "-XX:+PrintFlagsFinal", "-version"], { encoding: "utf8" }).stdout || "");
  const pick = (out, name) => ((out.split("\n").find(l => new RegExp("\\s" + name + "\\s").test(l)) || "").match(/=\s*(\S+)/) || [])[1];
  const def = flags([]), big = flags(["-Xmx32g"]);
  const vals = { ThreadStackSize: pick(def, "ThreadStackSize"), UseCompressedOops: pick(def, "UseCompressedOops"), "UseCompressedOops with -Xmx32g": pick(big, "UseCompressedOops"), ObjectAlignmentInBytes: pick(def, "ObjectAlignmentInBytes") };
  const ok = vals.ThreadStackSize === "1024" && vals.UseCompressedOops === "true" && vals["UseCompressedOops with -Xmx32g"] === "false" && vals.ObjectAlignmentInBytes === "8";
  if (!ok) failures++;
  console.log(`${(ok ? "ok" : "FAILED").padEnd(10)} JVM flags: ${JSON.stringify(vals)}`);
  report.push(`## java -XX:+PrintFlagsFinal -version`, ``, `Status: ${ok ? "ok" : "FAILED"} (expected a 1024 KB thread stack, compressed references on by default and off with -Xmx32g, 8-byte object alignment; Linux x64).`, ``, "```", JSON.stringify(vals, null, 1), "```", ``);
}

fs.writeFileSync(path.join(HERE, "verify-report.md"), report.join("\n") + "\n");
console.log(failures ? `${failures} check(s) failed` : "all checks passed" + (RECORD ? " (expected outputs recorded)" : ""));
process.exit(failures ? 1 : 0);
