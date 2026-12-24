// Shared helpers for the interview-layer browser tests (tests/e2e/interview-*.mjs): the fixture
// files, a fake clock, a seeded state, console and network watching, keyboard helpers and the
// real JDK 21 run of downloaded harnesses.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { buildFixture, ROOT, OUT_DIR } from "./interview-fixture.mjs";

export { ROOT };
export const JAVA = process.env.JAVA21 || "/root/.local/share/mise/installs/java/corretto-21.0.13.1.2/bin/java";
export const SHOTS = path.join(OUT_DIR, "out");
fs.mkdirSync(SHOTS, { recursive: true });
let files = null;
/** { sample, empty } file URLs of the fixtures (built once per process). */
export function fixtures() {
  if (!files) files = { sample: pathToFileURL(buildFixture({ sample: true })).href, empty: pathToFileURL(buildFixture({ sample: false })).href };
  return files;
}

const results = [];
export function check(name, ok, detail = "") {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail !== "" && detail != null ? "  · " + String(detail).slice(0, 400) : ""}`);
  return !!ok;
}
export function summary() {
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed.`);
  if (failed.length) { console.log("Failed:"); for (const f of failed) console.log(" -", f.name, f.detail ? "· " + String(f.detail).slice(0, 400) : ""); }
  return failed.length;
}
/** Runs fn and turns an exception into a failed check. */
export async function flow(name, fn) {
  try { await fn(); } catch (e) { check(`${name}: finished without an exception`, false, e && e.stack ? e.stack.split("\n").slice(0, 5).join(" | ") : e); }
}
const watchers = [];
/** Console errors and warnings, page errors, and any request that is not file:, blob: or data:. */
export function watch(page, label) {
  const w = { label, errors: [], requests: [] };
  page.on("console", m => { if (m.type() === "error" || m.type() === "warning") w.errors.push(`${label}: console.${m.type()}: ${m.text()}`); });
  page.on("pageerror", e => w.errors.push(`${label}: pageerror: ${e.message}`));
  page.on("request", r => { const u = r.url(); if (!/^(file|blob|data):/.test(u)) w.requests.push(u); });
  watchers.push(w);
  return w;
}
export const allWatchers = () => watchers;

/** An onboarded learner who started on Monday 4 January 2027, merged with `over`. */
export function state(over = {}) {
  const base = { schemaVersion: 1, profile: { name: "Purvam", startDate: "2027-01-04", onboarded: true, integrityAt: "2027-01-04" }, settings: { theme: "light", motion: "reduce", pace: "standard" } };
  const s = Object.assign({}, base, over);
  s.settings = Object.assign({}, base.settings, over.settings);
  s.profile = Object.assign({}, base.profile, over.profile);
  return s;
}
export const launch = () => chromium.launch();
/** A context with downloads, the state in localStorage before load, and a fake clock at `time`. */
export async function open(browser, { width = 1440, height = 900, data, time = "2027-05-15T18:00:00", file = "sample", label, drafts } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  await ctx.addInitScript(([s]) => { if (!localStorage.getItem("dsa-mastery:v1")) localStorage.setItem("dsa-mastery:v1", s); }, [JSON.stringify(data || state())]);
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date(time) });
  watch(page, `${label || file} ${width}`);
  page.base = fixtures()[file];
  if (drafts) {
    await page.goto(page.base + "#/today");
    await page.waitForFunction(() => document.documentElement.getAttribute("data-ready") === "true");
    await page.evaluate(async d => { for (const [k, v] of Object.entries(d)) await window.DSA.drafts.put(k, v); }, drafts);
  }
  return { ctx, page };
}
export const rendered = (page, hash) => page.waitForFunction(h => document.querySelector("main") && document.querySelector("main").getAttribute("data-rendered") === h, hash, { timeout: 20000 });
export async function go(page, hash) { await page.goto(page.base + hash); await rendered(page, hash); }
/** Reloads and waits until the route in the address bar (which a screen may have rewritten) is drawn again. */
export async function reload(page) {
  const hash = await page.evaluate(() => location.hash);
  await page.reload();
  await rendered(page, hash);
}
export async function nav(page, hash) { await page.evaluate(h => { location.hash = h; }, hash); await rendered(page, hash); }
/** The saved state (a plain copy). */
export const S = page => page.evaluate(() => JSON.parse(JSON.stringify(window.DSA.store.data)));
export const flush = page => page.evaluate(() => (window.DSA.store.flush ? window.DSA.store.flush() : window.DSA.store.save()));
export const visible = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); if (!el) return false; const cs = getComputedStyle(el); return cs.display !== "none" && cs.visibility !== "hidden" && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }, sel);
export const text = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); return el ? el.textContent.replace(/\s+/g, " ").trim() : null; }, sel);
/** Tab (or Shift+Tab) until the focused element matches the selector. */
export async function tabTo(page, selector, { max = 400, back = false } = {}) {
  for (let i = 0; i <= max; i++) {
    if (await page.evaluate(s => !!document.activeElement && document.activeElement.matches(s), selector)) return i;
    // the code editor keeps Tab for indenting: Esc, then Tab leaves it (as its help text says)
    if (await page.evaluate(() => !!document.activeElement && document.activeElement.classList.contains("ed-input"))) await page.keyboard.press("Escape");
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
  }
  throw new Error(`Tab${back ? " backwards" : ""} never reached ${selector}`);
}
export const focused = page => page.evaluate(() => { const a = document.activeElement; return a ? (a.getAttribute("data-testid") || a.id || a.tagName) : null; });

// ------------------------------------------------------------------ real JDK 21 runs
const RUNS = path.join(OUT_DIR, "runs");
export function freshDir(name) { const d = path.join(RUNS, name); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); return d; }
export async function saveDownload(download, dir) { const p = path.join(dir, download.suggestedFilename()); await download.saveAs(p); return p; }
const ENV = Object.assign({}, process.env, { PATH: path.dirname(JAVA) + ":" + process.env.PATH });
const lastResult = out => (out.split("\n").reverse().find(l => l.startsWith("RESULT ")) || "").trim();
/** java --source 21 <file> → { status, out, result } */
export function runSource(file) {
  const r = spawnSync(JAVA, ["--source", "21", path.basename(file)], { cwd: path.dirname(file), encoding: "utf8", timeout: 240000, env: ENV, maxBuffer: 64e6 });
  const out = (r.stdout || "") + (r.stderr || "");
  return { status: r.status, out, result: lastResult(out) };
}
/** Unzips a judge package and runs bash run-tests.sh → { status, out, result } */
export function runJudge(zip) {
  const dir = path.dirname(zip);
  const u = spawnSync("unzip", ["-o", "-q", path.basename(zip)], { cwd: dir, encoding: "utf8" });
  if (u.status !== 0) return { status: u.status, out: u.stderr || "unzip failed", result: "" };
  const folder = path.join(dir, path.basename(zip, ".zip"));
  const r = spawnSync("bash", ["run-tests.sh"], { cwd: folder, encoding: "utf8", timeout: 300000, env: ENV, maxBuffer: 64e6 });
  const out = (r.stdout || "") + (r.stderr || "");
  return { status: r.status, out, result: lastResult(out) };
}
export const javaAvailable = () => fs.existsSync(JAVA);
