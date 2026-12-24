// Shared helpers for the plan-screen browser tests (tests/e2e/plan-*.mjs).
// The page is the built course file; set COURSE_HTML to test another build
// (default: .work/app-plan/course.html from `node .work/app-plan/build.mjs`, else the root file).
import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const local = path.join(ROOT, ".work/app-plan/course.html");
export const HTML = process.env.COURSE_HTML || (fs.existsSync(local) ? local : path.join(ROOT, "dsa-mastery-java-course.html"));
export const FILE = pathToFileURL(HTML).href;
export const OUT = path.join(ROOT, process.env.OUT_DIR || ".work/app-plan/out");
fs.mkdirSync(OUT, { recursive: true });

const results = [];
export function check(name, ok, detail = "") {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail !== "" && detail != null ? "  · " + String(detail).slice(0, 300) : ""}`);
  return !!ok;
}
export function summary() {
  const failed = results.filter(r => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed.`);
  if (failed.length) { console.log("Failed:"); for (const f of failed) console.log(" -", f.name, f.detail ? "· " + String(f.detail).slice(0, 300) : ""); }
  return failed.length;
}
/** Collects console errors and warnings, page errors and any request that is not file:, blob: or data:. */
export function watch(page, label = "page") {
  const errors = [], requests = [];
  page.on("console", m => { if (m.type() === "error" || m.type() === "warning") errors.push(`${label} console.${m.type()}: ${m.text()}`); });
  page.on("pageerror", e => errors.push(`${label} pageerror: ${e.message}`));
  page.on("request", r => { const u = r.url(); if (!u.startsWith("file://") && !u.startsWith("blob:") && !u.startsWith("data:")) requests.push(u); });
  return { errors, requests };
}
/** A saved state with the profile onboarded, merged with `over` (settings are merged too). */
export function state(over = {}) {
  const base = { schemaVersion: 1, profile: { name: "Purvam", startDate: "2027-01-04", onboarded: true, integrityAt: "2027-01-04" }, settings: { theme: "light", motion: "reduce", pace: "standard" } };
  const s = Object.assign({}, base, over);
  s.settings = Object.assign({}, base.settings, over.settings);
  s.profile = Object.assign({}, base.profile, over.profile);
  return s;
}
export const launch = () => chromium.launch();
/** A context and page at a viewport, with a fake clock installed at `time` and the state in localStorage before load. */
export async function open(browser, { width = 1440, height = 900, data, time = "2027-01-04T18:30:00", seed = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  if (seed) await ctx.addInitScript(([s]) => { if (!localStorage.getItem("dsa-mastery:v1")) localStorage.setItem("dsa-mastery:v1", s); }, [JSON.stringify(data || state())]);
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date(time) });
  return { ctx, page };
}
export async function go(page, hash) {
  await page.goto(FILE + hash);
  await page.waitForFunction(h => document.querySelector("main") && document.querySelector("main").getAttribute("data-rendered") === h, hash, { timeout: 20000 });
}
export async function nav(page, hash) {
  await page.evaluate(h => { location.hash = h; }, hash);
  await page.waitForFunction(h => document.querySelector("main") && document.querySelector("main").getAttribute("data-rendered") === h, hash, { timeout: 20000 });
}
/** Renders a route again even when it is the current one, and waits for it. */
export async function show(page, hash) {
  await page.evaluate(h => { document.querySelector("main").removeAttribute("data-rendered"); window.DSA.router.go(h); }, hash);
  await page.waitForFunction(h => document.querySelector("main") && document.querySelector("main").getAttribute("data-rendered") === h, hash, { timeout: 20000 });
}
/** Moves the fake clock to a local time ("2027-01-09T19:00:00") and renders `hash` on that day. */
export async function setTime(page, time, hash) {
  await page.clock.setSystemTime(new Date(time));
  if (hash) await show(page, hash);
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
