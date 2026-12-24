// qa-lib.mjs · shared helpers for the consolidated browser suites (core-*, problem-*, widgets, b9).
//
//   COURSE_HTML=<file>   the page to test (default: the root dsa-mastery-java-course.html)
//   BROWSER=firefox      run in Firefox instead of Chromium (WebKit: BROWSER=webkit)
//   FIREFOX_LIBS=<dir>   extra library folder for Firefox (LD_LIBRARY_PATH), when the system lacks GTK 3
//   FIREFOX_HOME=<dir>   a writable HOME for Firefox, when the real one is read-only
//   JAVA21_HOME=<dir>    the JDK 21 used for the real harness runs (else the mise install, else PATH)
//
// Scratch files (downloads, harness runs, PDFs, logs) go to .work/qa/<suite>/, which is not committed.
import { chromium, firefox, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const HTML = path.resolve(process.env.COURSE_HTML || path.join(ROOT, "dsa-mastery-java-course.html"));
export const FILE = pathToFileURL(HTML).href;
export const BROWSER = (process.env.BROWSER || "chromium").toLowerCase();
export const KEY = "dsa-mastery:v1";

/** The scratch folder of a suite: .work/qa/<name>[-<browser>]/ */
export function outDir(name) {
  const d = path.join(ROOT, ".work/qa", BROWSER === "chromium" ? name : `${name}-${BROWSER}`);
  fs.mkdirSync(d, { recursive: true });
  return d;
}

// ------------------------------------------------------------------ results
const results = [];
export function check(name, ok, detail = "") {
  results.push({ name, ok: !!ok, detail });
  const d = detail !== "" && detail != null ? "  · " + String(detail).replace(/\s+/g, " ").slice(0, 400) : "";
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? (d.length < 140 ? d : "") : d}`);
  return !!ok;
}
/** Prints a line that is not a check (a measurement or a skipped part). */
export const note = text => console.log(`NOTE  ${text}`);
/** Runs fn; an exception becomes one failed check, so the rest of the suite still runs. */
export async function flow(name, fn) {
  const t0 = Date.now();
  try { await fn(); } catch (e) { check(`${name}: finished without an exception`, false, e && e.stack ? e.stack.split("\n").slice(0, 6).join(" | ") : e); }
  console.log(`      (${name}: ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
export function summary() {
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed.`);
  if (failed.length) { console.log("Failed:"); for (const f of failed) console.log(" -", f.name, f.detail ? "· " + String(f.detail).slice(0, 300) : ""); }
  return failed.length;
}

// ------------------------------------------------------------------ console and network
const watchers = [];
/** Console errors and warnings, page errors, and every request other than the page itself
 *  (file:, blob:, data:, or the http origin the page is served from). */
export function watch(page, label, { origin } = {}) {
  const w = { label, errors: [], requests: [] };
  page.on("console", m => { if (m.type() === "error" || m.type() === "warning") w.errors.push(`${label}: console.${m.type()}: ${m.text()}`); });
  page.on("pageerror", e => w.errors.push(`${label}: pageerror: ${e.message}`));
  page.on("request", r => {
    const u = r.url();
    if (/^(file|blob|data):/.test(u)) return;
    if (origin && u.startsWith(origin + "/")) return;
    w.requests.push(u);
  });
  watchers.push(w);
  return w;
}
/** Browser notices that are not page errors. Firefox logs one whenever a page uses a
 *  (De)CompressionStream (the course data is gzip): the engine defers a promise resolution as a
 *  security measure, and says so as a warning. Mozilla: it needs no action and does not come from
 *  the page's code (https://github.com/mozilla-firefox/firefox/blob/main/dom/docs/promise/safe-promise-resolve.md). */
export const BROWSER_NOTICES = BROWSER === "firefox" ? /The execution of microtasks on this page was reordered to avoid unsafe execution/ : null;
/** The two checks every suite ends with. `ignore` filters known browser-internal messages. */
export function finalChecks({ ignore = BROWSER_NOTICES } = {}) {
  let errors = watchers.flatMap(w => w.errors);
  const ignored = ignore ? errors.filter(e => ignore.test(e)) : [];
  if (ignore) errors = errors.filter(e => !ignore.test(e));
  if (ignored.length) note(`${ignored.length} browser message(s) ignored as not from the page: ${ignored[0].slice(0, 200)}`);
  check(`no console errors or warnings (${watchers.length} pages)`, errors.length === 0, errors.slice(0, 6).join(" | "));
  const requests = watchers.flatMap(w => w.requests.map(u => `${w.label}: ${u}`));
  check(`no network requests (${watchers.length} pages)`, requests.length === 0, requests.slice(0, 6).join(" | "));
}

// ------------------------------------------------------------------ browsers
/** Launches the browser named by BROWSER. */
export async function launch() {
  if (BROWSER === "firefox") {
    const env = Object.assign({}, process.env);
    if (process.env.FIREFOX_LIBS) env.LD_LIBRARY_PATH = process.env.FIREFOX_LIBS + (env.LD_LIBRARY_PATH ? ":" + env.LD_LIBRARY_PATH : "");
    if (process.env.FIREFOX_HOME) {
      const h = path.resolve(process.env.FIREFOX_HOME);
      for (const d of [".cache", ".config", ".local/share", "tmp"]) fs.mkdirSync(path.join(h, d), { recursive: true });
      Object.assign(env, { HOME: h, XDG_CACHE_HOME: h + "/.cache", XDG_CONFIG_HOME: h + "/.config", XDG_DATA_HOME: h + "/.local/share", TMPDIR: h + "/tmp" });
    }
    return firefox.launch({ env, timeout: 60000 });
  }
  if (BROWSER === "webkit") return webkit.launch();
  return chromium.launch();
}
export const isChromium = () => BROWSER === "chromium";

/** An onboarded learner (start Monday 4 January 2027), merged with `over` (profile and settings merged too). */
export function state(over = {}) {
  const base = { schemaVersion: 1, profile: { name: "Purvam", startDate: "2027-01-04", onboarded: true, integrityAt: "2027-01-04" }, settings: { theme: "light", motion: "reduce", pace: "standard" } };
  const s = Object.assign({}, base, over);
  s.settings = Object.assign({}, base.settings, over.settings);
  s.profile = Object.assign({}, base.profile, over.profile);
  return s;
}

/**
 * A context and a page. Options: width, height, data (the saved state; null for a first run),
 * time (installs a fake clock at that local time), label, base (the page URL), context options
 * (colorScheme, reducedMotion, hasTouch, isMobile, deviceScaleFactor), permissions.
 */
export async function open(browser, o = {}) {
  const { width = 1440, height = 900, data = state(), time, label, base = FILE, permissions, origin } = o;
  const ctxOpts = { viewport: { width, height }, acceptDownloads: true };
  for (const k of ["colorScheme", "reducedMotion", "hasTouch", "isMobile", "deviceScaleFactor"]) if (o[k] !== undefined) ctxOpts[k] = o[k];
  if (BROWSER !== "chromium") delete ctxOpts.isMobile;          // Chromium only
  const ctx = await browser.newContext(ctxOpts);
  if (permissions && isChromium()) await ctx.grantPermissions(permissions).catch(() => {});
  if (data) await ctx.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, JSON.stringify(data)]);
  const page = await ctx.newPage();
  if (time) await page.clock.install({ time: new Date(time) });
  page.base = base;
  watch(page, label || `${width}px`, { origin });
  return { ctx, page };
}

export const rendered = (page, hash, timeout = 30000) => page.waitForFunction(h => { const m = document.querySelector("main"); return !!m && m.getAttribute("data-rendered") === h; }, hash, { timeout });
export const ready = page => page.waitForFunction(() => document.documentElement.getAttribute("data-ready") === "true", null, { timeout: 30000 });
/** Loads the page at `hash` and waits until that route is drawn. */
export async function go(page, hash) { await page.goto((page.base || FILE) + hash); await rendered(page, hash); }
/** Changes the hash in the running page and waits for the render. */
export async function nav(page, hash) { await page.evaluate(h => { location.hash = h; }, hash); await rendered(page, hash); }
/** Renders a route again even when it is the current one. */
export async function show(page, hash) {
  await page.evaluate(h => { document.querySelector("main").removeAttribute("data-rendered"); window.DSA.router.go(h); }, hash);
  await rendered(page, hash);
}
/** Reloads and waits until the route in the address bar is drawn again. */
export async function reload(page) {
  const hash = await page.evaluate(() => location.hash);
  await page.reload();
  await rendered(page, hash);
}
/** A plain copy of the saved state. */
export const S = page => page.evaluate(() => JSON.parse(JSON.stringify(window.DSA.store.data)));
/** What localStorage holds right now (parsed), after flushing pending saves. */
export const saved = page => page.evaluate(k => { window.DSA.store.flush ? window.DSA.store.flush() : window.DSA.store.save(); return JSON.parse(localStorage.getItem(k)); }, KEY);
export const text = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); return el ? el.textContent.replace(/\s+/g, " ").trim() : null; }, sel);
/** Playwright's visibility (a non-empty box, not visibility: hidden) of the first match; false when absent. */
export const visible = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);
export const count = (page, sel) => page.locator(sel).count();
export const sleep = ms => new Promise(r => setTimeout(r, ms));
/** Page-level horizontal overflow in px (0 when none). */
export const hOverflow = page => page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth));
/** The widest element sticking out of the viewport that is not inside a scroll container. */
export const overflowCulprit = page => page.evaluate(() => {
  const W = document.documentElement.clientWidth; let worst = null;
  for (const el of document.querySelectorAll("body *")) {
    const b = el.getBoundingClientRect();
    if (b.right <= W + 0.5 || !b.width) continue;
    let p = el.parentElement, clipped = false;
    while (p && p !== document.body) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) { if (p.getBoundingClientRect().right <= W + 0.5) { clipped = true; break; } } p = p.parentElement; }
    if (!clipped && getComputedStyle(el).position !== "fixed" && (!worst || b.right > worst.right)) worst = { right: Math.round(b.right), el: el.tagName.toLowerCase() + (typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).join(".") : ""), text: (el.textContent || "").trim().slice(0, 40) };
  }
  return worst;
});

/** Tab (or Shift+Tab) until the focused element matches `selector`; returns the number of presses. */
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
/** Whether the focused element (or the label drawn for a visually hidden input) shows a focus ring. */
export const focusRing = page => page.evaluate(() => {
  const el = document.activeElement; if (!el || el === document.body) return false;
  const cands = [el, el.nextElementSibling, el.closest("label"), el.parentElement].filter(Boolean);
  return cands.some(t => { const cs = getComputedStyle(t); return (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) || /0px 0px 0px [1-9]/.test(cs.boxShadow); });
});

// ------------------------------------------------------------------ downloads and real JDK 21 runs
function findJava() {
  const c = [];
  if (process.env.JAVA21) c.push(process.env.JAVA21);
  if (process.env.JAVA21_HOME) c.push(path.join(process.env.JAVA21_HOME, "bin/java"));
  const base = "/root/.local/share/mise/installs/java";
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base).sort()) if (/^(corretto-)?21\.\d/.test(d)) c.push(path.join(base, d, "bin/java"));
  for (const j of c) if (fs.existsSync(j)) return j;
  const which = spawnSync("java", ["-version"], { encoding: "utf8" });
  return which.status === 0 && /version "21/.test(which.stderr || "") ? "java" : null;
}
export const JAVA = findJava();
const JENV = Object.assign({}, process.env, JAVA && JAVA !== "java" ? { PATH: path.dirname(JAVA) + ":" + process.env.PATH } : {});
let pwshPath;
/** PowerShell 7 (pwsh) if it can run here, else null; looked up once, on first use. */
export function pwsh() {
  if (pwshPath === undefined) pwshPath = ["pwsh", "/opt/microsoft/powershell/7/pwsh", path.join(ROOT, ".work/pwsh/pwsh")].find(p => spawnSync(p, ["-NoProfile", "-Command", "1"], { encoding: "utf8", env: psEnv() }).status === 0) || null;
  return pwshPath;
}
function psEnv() {
  const h = path.join(ROOT, ".work/home");
  for (const d of [".local/share", ".config", ".cache"]) fs.mkdirSync(path.join(h, d), { recursive: true });
  return Object.assign({}, JENV, { HOME: h, XDG_DATA_HOME: path.join(h, ".local/share"), XDG_CONFIG_HOME: path.join(h, ".config"), XDG_CACHE_HOME: path.join(h, ".cache"), POWERSHELL_TELEMETRY_OPTOUT: "1" });
}
export function freshDir(parent, name) { const d = path.join(parent, name); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); return d; }
/** Clicks `selector` and saves the download into `dir`; returns the file path. */
export async function download(page, selector, dir) {
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }), page.click(selector)]);
  const p = path.join(dir, dl.suggestedFilename());
  await dl.saveAs(p);
  return p;
}
const lastResult = out => (out.split("\n").reverse().find(l => l.startsWith("RESULT ")) || "").trim();
/** java --source 21 <file> [args] → { status, out, result } */
export function runSource(file, args = []) {
  const r = spawnSync(JAVA, ["--source", "21", path.basename(file), ...args], { cwd: path.dirname(file), encoding: "utf8", timeout: 240000, env: JENV, maxBuffer: 64e6 });
  const out = (r.stdout || "") + (r.stderr || "");
  return { status: r.status, out, result: lastResult(out) };
}
/** Unzips a judge package and runs bash run-tests.sh → { status, out, result, dir } */
export function runJudge(zip) {
  const dir = path.dirname(zip);
  const u = spawnSync("unzip", ["-o", "-q", path.basename(zip)], { cwd: dir, encoding: "utf8" });
  if (u.status !== 0) return { status: u.status, out: u.stderr || "unzip failed", result: "" };
  const folder = path.join(dir, path.basename(zip, ".zip"));
  const r = spawnSync("bash", ["run-tests.sh"], { cwd: folder, encoding: "utf8", timeout: 300000, env: JENV, maxBuffer: 64e6 });
  const out = (r.stdout || "") + (r.stderr || "");
  return { status: r.status, out, result: lastResult(out), dir: folder };
}
/** Runs run-tests.ps1 with PowerShell 7 (as on Windows) in an unzipped judge folder, or null without pwsh. */
export function runJudgePs(folder) {
  const PWSH = pwsh();
  if (!PWSH) return null;
  fs.rmSync(path.join(folder, "build"), { recursive: true, force: true });
  fs.rmSync(path.join(folder, "out"), { recursive: true, force: true });
  const r = spawnSync(PWSH, ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "run-tests.ps1"], { cwd: folder, encoding: "utf8", timeout: 300000, env: psEnv(), maxBuffer: 64e6 });
  const out = (r.stdout || "") + (r.stderr || "");
  return { status: r.status, out, result: lastResult(out) };
}
/** The RESULT line with the last digit of its pass pattern flipped: the check code no longer matches. */
export function tamper(line) {
  const m = /^(RESULT \S+ \S+ )(\d+)\/(\d+) ([01]+) (\S+)$/.exec(line);
  if (!m) return line + "x";
  return `${m[1]}${m[2]}/${m[3]} ${m[4].slice(0, -1) + (m[4].endsWith("1") ? "0" : "1")} ${m[5]}`;
}

/** Ends the suite: summary, browser closed, exit code. */
export async function finish(browser) {
  if (browser) await browser.close().catch(() => {});
  process.exit(summary() ? 1 : 0);
}
