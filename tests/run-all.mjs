#!/usr/bin/env node
// run-all.mjs · every check of the course, in order, with one summary table at the end (npm test):
//   1. tools/validate.mjs            the content validator
//   2. tools/run-java.mjs            every problem's Java checks (cached: only changed problems run)
//   3. tools/run-examples.mjs        every worked example, drill and template (cached)
//   4. tools/verify-widgets.mjs      every visualiser against its Java mirror
//   5. tools/build.mjs               validates again and writes dsa-mastery-java-course.html
//   6. tests/unit/*.test.mjs         the scheduler, quiz and plan unit tests
//   7. tests/e2e/*.mjs               every browser suite in Chromium, then b9.mjs in Firefox and
//                                    WebKit when they can start on this machine
// Logs go to .work/qa/run-all/<step>.log and a summary to .work/qa/run-all/summary.json.
//
// Usage: node tests/run-all.mjs [--only core-shell,b9] [--skip interview-a11y] [--no-firefox] [--no-webkit]
//   COURSE_HTML=<file>   build to and test that file instead of the root dsa-mastery-java-course.html
//   JAVA21_HOME=<dir>    the JDK 21 to use (otherwise found automatically)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LOGS = path.join(ROOT, ".work/qa/run-all");
fs.mkdirSync(LOGS, { recursive: true });
const args = process.argv.slice(2);
const list = name => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1].split(",").map(s => s.trim()).filter(Boolean) : null; };
const ONLY = list("--only"), SKIP = list("--skip") || [];
const HTML = path.resolve(process.env.COURSE_HTML || path.join(ROOT, "dsa-mastery-java-course.html"));
const STEP_TIMEOUT = 20 * 60 * 1000;

// ------------------------------------------------------------------ the steps
const steps = [
  { name: "validate", cmd: ["tools/validate.mjs"] },
  { name: "run-java", cmd: ["tools/run-java.mjs", "--jobs", String(Math.max(2, Math.min(6, os.cpus().length - 1)))] },
  { name: "run-examples", cmd: ["tools/run-examples.mjs"] },
  { name: "verify-widgets", cmd: ["tools/verify-widgets.mjs"] },
  { name: "build", cmd: ["tools/build.mjs"].concat(process.env.COURSE_HTML ? ["--out", HTML] : []) }
];
for (const f of fs.readdirSync(path.join(ROOT, "tests/unit")).filter(f => f.endsWith(".test.mjs")).sort()) steps.push({ name: "unit " + f.replace(/\.test\.mjs$/, ""), cmd: ["tests/unit/" + f] });
// browser suites: these first, in this order, then any other suite found in tests/e2e (helpers excluded)
const ORDER = ["core-shell", "core-storage", "core-import", "problem-flow", "problem-modes", "problem-editor", "problem-a11y", "widgets", "learn.e2e", "plan-flow", "plan-keyboard", "plan-a11y", "interview-flow", "interview-keyboard", "interview-a11y", "b9"];
const found = fs.readdirSync(path.join(ROOT, "tests/e2e")).filter(f => f.endsWith(".mjs") && !/-(lib|fixture|seed)\.mjs$/.test(f)).map(f => f.replace(/\.mjs$/, ""));
const suites = ORDER.filter(s => found.includes(s)).concat(found.filter(s => !ORDER.includes(s)).sort());
for (const s of suites) steps.push({ name: s, cmd: ["tests/e2e/" + s + ".mjs"], e2e: true });

// other browsers for b9: Firefox (with the unpacked GTK libraries and a writable HOME when the
// machine needs them, see QA-REPORT.md) and WebKit, each only when it can start here
function writable(dir) { try { fs.accessSync(dir, fs.constants.W_OK); const t = path.join(dir, ".qa-write-probe"); fs.writeFileSync(t, ""); fs.rmSync(t); return true; } catch { return false; } }
const ffEnv = {};
const ffLibs = path.join(os.homedir(), ".cache/ff-dnf/root/usr/lib64");
if (!process.env.FIREFOX_LIBS && fs.existsSync(ffLibs)) ffEnv.FIREFOX_LIBS = ffLibs;
if (!process.env.FIREFOX_HOME && !writable(os.homedir())) ffEnv.FIREFOX_HOME = path.join(ROOT, ".work/qa/ffhome");
function canLaunch(browser, extra) {
  const probe = `import("${path.join(ROOT, "tests/e2e/qa-lib.mjs").replace(/\\/g, "/")}").then(async q => { const b = await q.launch(); console.log("OK " + b.version()); await b.close(); }).catch(e => { console.log("NO " + String(e.message).split("\\n").filter(Boolean).slice(0, 40).join(" ")); process.exit(1); })`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", probe], { cwd: ROOT, encoding: "utf8", timeout: 90000, env: Object.assign({}, process.env, extra, { BROWSER: browser }) });
  const out = (r.stdout || "") + (r.stderr || "");
  const line = (r.stdout || "").trim().split("\n").pop() || (r.stderr || "").trim().split("\n")[0] || "no output";
  const libs = [...out.matchAll(/(lib[\w.+-]+\.so[\w.]*)/g)].map(m => m[1]);
  const info = /missing dependencies/i.test(out) ? `the system lacks libraries (${[...new Set(libs)].slice(0, 4).join(", ")}${libs.length > 4 ? ", …" : ""})` : line.replace(/^(OK|NO) /, "");
  return { ok: r.status === 0 && line.startsWith("OK"), info };
}
if (found.includes("b9")) {
  if (!args.includes("--no-firefox")) steps.push({ name: "b9 (Firefox)", cmd: ["tests/e2e/b9.mjs"], e2e: true, env: Object.assign({ BROWSER: "firefox" }, ffEnv), probe: "firefox" });
  if (!args.includes("--no-webkit")) steps.push({ name: "b9 (WebKit)", cmd: ["tests/e2e/b9.mjs"], e2e: true, env: { BROWSER: "webkit" }, probe: "webkit" });
}

// ------------------------------------------------------------------ running
const pick = s => (!ONLY || ONLY.some(o => s.name === o || s.name.startsWith(o + " ") || s.name.replace(/[()]/g, "") === o)) && !SKIP.some(o => s.name === o || s.name.startsWith(o + " "));
function run(step) {
  return new Promise(resolve => {
    const log = path.join(LOGS, step.name.replace(/[^a-z0-9.-]+/gi, "_") + ".log");
    const out = fs.createWriteStream(log);
    const env = Object.assign({}, process.env, { COURSE_HTML: HTML, FORCE_COLOR: "0" }, step.env || {});
    const t0 = Date.now();
    const child = spawn(process.execPath, step.cmd, { cwd: ROOT, env });
    let text = "";
    const take = d => { text += d; out.write(d); };
    child.stdout.on("data", take);
    child.stderr.on("data", take);
    const timer = setTimeout(() => { take(`\n[run-all] killed after ${STEP_TIMEOUT / 60000} minutes\n`); child.kill("SIGKILL"); }, STEP_TIMEOUT);
    child.on("close", code => { clearTimeout(timer); out.end(); resolve({ code, text, ms: Date.now() - t0, log: path.relative(ROOT, log) }); });
  });
}
function counts(step, text) {
  const m = [...text.matchAll(/(\d+) of (\d+) (?:\w+ )?(?:checks|tests) passed/g)].pop();
  if (m) return `${m[1]}/${m[2]}`;
  const tool = [...text.matchAll(new RegExp(`^${step.name}: (.*)$`, "gm"))].pop();
  if (tool) return tool[1].replace(/\s+/g, " ").slice(0, 70);
  const any = [...text.matchAll(/^(validate|build|run-java|run-examples|verify-widgets): (.*)$/gm)].pop();
  return any ? any[2].slice(0, 70) : "";
}

const env = { node: process.version, playwright: (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "node_modules/playwright/package.json"), "utf8")).version; } catch { return "?"; } })(), java: (() => { const j = process.env.JAVA21_HOME ? path.join(process.env.JAVA21_HOME, "bin/java") : "java"; const base = "/root/.local/share/mise/installs/java"; let cmd = j; if (j === "java" && fs.existsSync(base)) { const d = fs.readdirSync(base).sort().find(d => /^(corretto-)?21\./.test(d)); if (d) cmd = path.join(base, d, "bin/java"); } const r = spawnSync(cmd, ["-version"], { encoding: "utf8" }); return ((r.stderr || "").split("\n")[0] || "not found").trim(); })() };
console.log(`run-all: ${new Date().toISOString()} · Node ${env.node} · Playwright ${env.playwright} · ${env.java}`);
console.log(`run-all: testing ${path.relative(ROOT, HTML) || HTML}; logs in ${path.relative(ROOT, LOGS)}/\n`);
const rows = [];
const t0 = Date.now();
for (const step of steps.filter(pick)) {
  if (step.probe) {
    const p = canLaunch(step.probe, step.env);
    if (!p.ok) { rows.push({ name: step.name, result: "SKIP", counts: "cannot start here: " + p.info.slice(0, 90), ms: 0, log: "" }); console.log(`SKIP  ${step.name}: ${p.info.slice(0, 160)}`); continue; }
    step.version = p.info;
  }
  if (process.stdout.isTTY) process.stdout.write(`....  ${step.name}${step.version ? " " + step.version : ""}\r`);
  const r = await run(step);
  const row = { name: step.name, result: r.code === 0 ? "PASS" : "FAIL", counts: counts(step, r.text), ms: r.ms, log: r.log };
  rows.push(row);
  console.log(`${row.result}  ${step.name}${step.version ? " " + step.version : ""} · ${row.counts} · ${(r.ms / 1000).toFixed(0)} s`.padEnd(process.stdout.isTTY ? 60 : 0));
  if (r.code !== 0) for (const l of r.text.split("\n").filter(l => /^FAIL|Error|error:/.test(l)).slice(0, 8)) console.log("      " + l.slice(0, 200));
}

// ------------------------------------------------------------------ summary
const w = Math.max(...rows.map(r => r.name.length), 4);
const line = (a, b, c, d) => `| ${a.padEnd(w)} | ${b.padEnd(6)} | ${c.padEnd(52)} | ${d.padStart(6)} |`;
console.log("\n" + line("Step", "Result", "Checks or summary", "Time"));
console.log(`|${"-".repeat(w + 2)}|--------|${"-".repeat(54)}|--------|`);
for (const r of rows) console.log(line(r.name, r.result, r.counts.slice(0, 52), r.ms ? `${(r.ms / 1000).toFixed(0)} s` : "-"));
const failed = rows.filter(r => r.result === "FAIL");
const total = Date.now() - t0;
console.log(`\n${rows.length - failed.length - rows.filter(r => r.result === "SKIP").length} passed, ${failed.length} failed, ${rows.filter(r => r.result === "SKIP").length} skipped · ${(total / 60000).toFixed(1)} minutes`);
fs.writeFileSync(path.join(LOGS, "summary.json"), JSON.stringify({ at: new Date().toISOString(), env, html: path.relative(ROOT, HTML), bytes: fs.existsSync(HTML) ? fs.statSync(HTML).size : null, rows, minutes: +(total / 60000).toFixed(1) }, null, 1));
process.exit(failed.length ? 1 : 0);
