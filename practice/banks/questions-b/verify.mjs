#!/usr/bin/env node
// verify.mjs · reruns every check behind the "Questions B" bank (src/content/questions/choosing.js,
// proofs.js and testing.js) with JDK 21. Each program's stable output lines must equal
// expected/<Program>.txt; lines that start with [timing] or [varies] change from run to run, so they
// are shown in the report but not compared.
// Usage: node practice/banks/questions-b/verify.mjs [--record]
// The report goes to practice/banks/questions-b/verify-report.md.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const RECORD = process.argv.includes("--record");

const base = "/root/.local/share/mise/installs/java";
let JBIN = process.env.JAVA21_HOME ? path.join(process.env.JAVA21_HOME, "bin") : null;
if (!JBIN && fs.existsSync(base)) for (const d of fs.readdirSync(base).sort()) if (/^(corretto-)?21\.\d/.test(d) && fs.existsSync(path.join(base, d, "bin/java"))) JBIN = path.join(base, d, "bin");
const JAVA = JBIN ? path.join(JBIN, "java") : "java", JAVAC = JBIN ? path.join(JBIN, "javac") : "javac";
const VERSION = (spawnSync(JAVA, ["-version"], { encoding: "utf8" }).stderr || "").split("\n")[0].trim();

const programs = [
  { file: "SourceFactsB.java" },
  { file: "GraphSearch.java" },
  { file: "ShortestPaths.java" },
  { file: "CyclesAndOrder.java" },
  { file: "GreedyVsDp.java" },
  { file: "DpMethods.java" },
  { file: "Selection.java" },
  { file: "PrefixQueries.java" },
  { file: "RangeQueries.java" },
  { file: "Invariants.java" },
  { file: "TestingDemos.java" },
  { file: "AssertDemo.java" },
  { file: "AssertDemo.java", flags: ["-ea"], expect: "AssertDemo.ea.txt" },
  { file: "Budgets.java" }
];

const varying = line => /^\[(timing|varies)\]/.test(line);
const report = [`# Questions B: verification report`, ``, `Run on ${new Date().toISOString().slice(0, 10)} with ${VERSION}.`, ``,
  `Lines starting with [timing] or [varies] are shown but not compared; every other line must match expected/.`, ``];
let failures = 0;
fs.mkdirSync(path.join(HERE, "expected"), { recursive: true });

for (const p of programs) {
  const args = [...(p.flags || []), "--source", "21", p.file];
  const t0 = Date.now();
  const r = spawnSync(JAVA, args, { cwd: HERE, encoding: "utf8", timeout: 900_000, maxBuffer: 1 << 26 });
  const out = (r.stdout || "") + (r.stderr ? r.stderr : "");
  const stable = out.split("\n").filter(l => l && !varying(l)).join("\n") + "\n";
  const expFile = path.join(HERE, "expected", p.expect || p.file.replace(/\.java$/, ".txt"));
  let status;
  if (r.status !== 0) status = `FAILED (exit ${r.status})`;
  else if (RECORD) { fs.writeFileSync(expFile, stable); status = "recorded"; }
  else if (!fs.existsSync(expFile)) status = "FAILED (no expected output; run with --record)";
  else status = fs.readFileSync(expFile, "utf8") === stable ? "ok" : "FAILED (output differs from expected/" + path.basename(expFile) + ")";
  if (status.startsWith("FAILED")) failures++;
  const cmd = `java ${args.join(" ")}`;
  console.log(`${status.padEnd(10)} ${cmd}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  report.push(`## ${cmd}`, ``, `Status: ${status}.`, ``, "```", out.trimEnd(), "```", ``);
}

{
  // javac must reject a non-void method that can finish without returning a value (te-recursion-bugs).
  const out = path.join(ROOT, ".work/questions-b/verify");
  fs.mkdirSync(out, { recursive: true });
  const r = spawnSync(JAVAC, ["--release", "21", "-d", out, "MissingReturn.java"], { cwd: path.join(HERE, "compile-errors"), encoding: "utf8" });
  const msg = (r.stdout || "") + (r.stderr || "");
  const ok = r.status !== 0 && msg.includes("error: missing return statement");
  if (!ok) failures++;
  console.log(`${(ok ? "ok" : "FAILED").padEnd(10)} javac --release 21 compile-errors/MissingReturn.java (must fail)`);
  report.push(`## javac --release 21 compile-errors/MissingReturn.java`, ``, `Expected: a compile error mentioning "missing return statement". Status: ${ok ? "ok" : "FAILED"}.`, ``, "```", msg.trimEnd() || "(no compiler messages)", "```", ``);
}

fs.writeFileSync(path.join(HERE, "verify-report.md"), report.join("\n") + "\n");
console.log(failures ? `${failures} check(s) failed` : "all checks passed" + (RECORD ? " (expected outputs recorded)" : ""));
process.exit(failures ? 1 : 0);
