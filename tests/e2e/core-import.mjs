// core-import.mjs · importing progress in the real build:
//   A. the real "DSA in 90 Days" guide (dsa-90-day-guide.html from the dsa-90-day-guide branch,
//      read with git show, never checked out): two attempts logged through its own form, its own
//      export file; then this course reads the guide's key from the same browser (file:// pages
//      share localStorage) and from the exported file, maps ids, outcomes, defects and retries,
//      and leaves the guide's key untouched; re-importing finds nothing new; Undo works;
//   B. a hand-made guide export with every kind of record (mocks, notes, CSES ids, unknown ids);
//   C. a backup restored from the Welcome screen on a second device (first run).
// Run: node tests/e2e/core-import.mjs   (COURSE_HTML=<file>; BROWSER=firefox)
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { launch, open, go, rendered, ready, watch, check, note, flow, finalChecks, finish, state, S, text, outDir, ROOT, FILE } from "./qa-lib.mjs";

const OUT = outDir("core-import");
const browser = await launch();

// the guide's page, from its own branch
function guideFile() {
  for (const ref of ["dsa-90-day-guide", "origin/dsa-90-day-guide"]) {
    const r = spawnSync("git", ["show", `${ref}:dsa-90-day-guide.html`], { cwd: ROOT, encoding: "utf8", maxBuffer: 64e6 });
    if (r.status === 0 && r.stdout.includes("dsa90.v1")) { const f = path.join(OUT, "dsa-90-day-guide.html"); fs.writeFileSync(f, r.stdout); return f; }
  }
  return null;
}

// ------------------------------------------------------------------ A. the real guide
await flow("real guide", async () => {
  const gf = guideFile();
  if (!gf) { note("the dsa-90-day-guide branch is not available locally: the real-guide part is skipped"); return; }
  const { ctx, page: guide } = await open(browser, { data: null, time: "2026-11-20T19:00:00", base: pathToFileURL(gf).href, label: "90-day guide" });
  await guide.goto(guide.base + "#log");
  await guide.waitForSelector("#logform");
  const logOne = async o => {
    await guide.fill("#f-date", o.date);
    await guide.selectOption("#f-prob", o.problem);
    await guide.fill("#f-min", String(o.minutes));
    await guide.selectOption("#f-seen", o.seen);
    await guide.selectOption("#f-solved", o.solved);
    await guide.selectOption("#f-hint", String(o.hint));
    await guide.selectOption("#f-explain", "yes");
    await guide.selectOption("#f-defect", o.defect);
    if (o.input) { await guide.fill("#f-input", o.input); await guide.fill("#f-exp", o.expected); await guide.fill("#f-obs", o.observed); await guide.fill("#f-first", o.first); await guide.fill("#f-cause", o.cause); await guide.fill("#f-repair", o.repair); }
    await guide.click('#logform button[type="submit"]');
    await guide.waitForTimeout(150);
  };
  await logOne({ date: "2026-11-18", problem: "LC34", minutes: 38, seen: "no", solved: "yes", hint: 2, defect: "bound", input: "[5,7,7,8,8,10], 8", expected: "[3,4]", observed: "infinite loop", first: "mid stays at lo", cause: "lo = mid with a lower midpoint", repair: "lo = mid + 1" });
  await logOne({ date: "2026-11-19", problem: "LC560", minutes: 45, seen: "no", solved: "no", hint: 0, defect: "update" });
  const g = await guide.evaluate(() => JSON.parse(localStorage.getItem("dsa90.v1")));
  check("the guide saved two attempts in its own key (dsa90.v1)", g && g.log && g.log.length === 2 && g.log.every(e => e.retries.length > 0), JSON.stringify(g && g.log && g.log.map(e => [e.problem, e.solved, e.hint, e.retries.length])));
  await guide.goto(guide.base + "#settings");
  await guide.waitForSelector("#export");
  const [d] = await Promise.all([guide.waitForEvent("download"), guide.click("#export")]);
  const exportFile = path.join(OUT, d.suggestedFilename());
  await d.saveAs(exportFile);
  const exp = JSON.parse(fs.readFileSync(exportFile, "utf8"));
  check("the guide's own export file has the documented wrapper", exp.app === "dsa90" && exp.data && exp.data.log.length === 2, `${path.basename(exportFile)} · ${Object.keys(exp).join(",")}`);
  const guideRaw = await guide.evaluate(() => localStorage.getItem("dsa90.v1"));

  // the course, in the same browser profile
  const page = await ctx.newPage();
  watch(page, "course (after the guide)");
  await page.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, ["dsa-mastery:v1", JSON.stringify(state({ profile: { startDate: "2026-12-21" } }))]);
  await page.clock.install({ time: new Date("2026-12-23T19:00:00") });
  await page.goto(FILE + "#/settings/import");
  await rendered(page, "#/settings/import");
  check("the importer finds the guide's data in this browser", (await page.locator('[data-testid="dsa90-browser"]').count()) === 1);
  await page.click('[data-testid="dsa90-browser"]');
  await page.waitForSelector('[data-testid="dsa90-apply"]');
  const sum = await text(page, "#dsa90-result");
  check("a summary comes first: two attempts and the pending retries", /What will be imported/.test(sum) && /Attempts[^0-9]*2/.test(sum), sum.slice(0, 220));
  check("nothing is imported before Import is pressed", (await page.evaluate(() => DSA.store.data.attempts.length)) === 0);
  await page.click('[data-testid="dsa90-apply"]');
  await page.waitForFunction(() => DSA.store.data.attempts.length === 2);
  const st = await S(page);
  const a34 = st.attempts.find(a => a.problem === "P0034"), a560 = st.attempts.find(a => a.problem === "P0560");
  check("LC34 → P0034: hinted (H2), off-by-one, the bug fields kept, mode imported", a34 && a34.outcome === "hinted" && a34.hint === 2 && a34.defect === "off-by-one" && a34.mode === "imported" && a34.minutes === 38 && a34.bug && /lo = mid \+ 1/.test(a34.bug.repair || ""), JSON.stringify(a34));
  check("LC560 → P0560: not solved becomes failed, update order", a560 && a560.outcome === "failed" && a560.defect === "update-order", JSON.stringify(a560));
  const pend = g.log.flatMap(e => e.retries.filter(r => !r.status).map(r => r.due)).sort();
  const got = st.retries.filter(r => r.source === "dsa90").map(r => r.due).sort();
  check("the guide's pending retries become idea retries on their own dates", got.length === pend.length && got.join() === pend.join() && st.retries.every(r => r.kind === "idea"), `${got.join(",")} vs ${pend.join(",")}`);
  check("an undo checkpoint was taken", await page.evaluate(() => DSA.store.undoAvailable));
  check("the guide's key is left exactly as it was", (await page.evaluate(() => localStorage.getItem("dsa90.v1"))) === guideRaw);
  await page.click('[data-testid="dsa90-browser"]');
  await page.waitForSelector('[data-testid="dsa90-apply"]');
  check("reading it again finds nothing new (Import is disabled)", await page.isDisabled('[data-testid="dsa90-apply"]'));
  await page.evaluate(() => DSA.backup.undo());
  await page.waitForFunction(() => DSA.store.data.attempts.length === 0);
  check("Undo removes the imported entries", true);
  await page.setInputFiles('[data-testid="dsa90-file"]', exportFile);
  await page.waitForSelector('[data-testid="dsa90-apply"]');
  await page.click('[data-testid="dsa90-apply"]');
  await page.waitForFunction(() => DSA.store.data.attempts.length === 2);
  check("the guide's export file imports the same entries", (await S(page)).attempts.map(a => a.problem).sort().join() === "P0034,P0560");
  await ctx.close();
});

// ------------------------------------------------------------------ B. every kind of record
await flow("hand-made guide export", async () => {
  const guide = { app: "dsa90", version: 3, exported: "2026-11-30T10:00:00Z", data: {
    settings: { start: "2026-09-01", cat: "x" }, days: {},
    problems: { LC34: { hint: "Two binary searches", committed: "lower bound twice", contract: "first and last index" }, LC9999: { contract: "unknown" } },
    log: [
      { id: 1, date: "2026-09-02", problem: "LC560", problemTitle: "Subarray Sum Equals K", seen: "yes", solved: true, hint: 0, minutes: 25, defect: "none", retries: [{ due: "2026-09-16", status: "" }] },
      { id: 2, date: "2026-09-03", problem: "LC34", problemTitle: "Find First and Last Position of Element in Sorted Array", seen: "no", solved: true, hint: 2, minutes: 38, defect: "bound", input: "[1,3,5,7], 7", expected: "[3,3]", observed: "loop", first: "mid", cause: "mid = left = (right-left)/2", repair: "lo + (hi - lo) / 2", retries: [{ due: "2026-09-06", status: "pass" }, { due: "2026-09-17", status: "" }] },
      { id: 3, date: "2026-09-04", problem: "LC4242", problemTitle: "Made Up Problem", solved: false, hint: 1, minutes: 60, defect: "state" },
      { id: 4, date: "2026-09-05", problem: "CSES1068", problemTitle: "Weird Algorithm", solved: true, hint: 4, minutes: 10, defect: "mod" }
    ],
    skills: {}, mocks: { "30": { correctness: 3, explanation: 2, tests: 2, complexity: 3, time: 2, repair: 1 } }, displaced: [], handled: [] } };
  const f = path.join(OUT, "dsa90-handmade.json");
  fs.writeFileSync(f, JSON.stringify(guide));
  const { ctx, page } = await open(browser, { label: "dsa90 file", data: state({ profile: { startDate: "2026-12-21" } }) });
  await go(page, "#/settings/import");
  await page.setInputFiles('[data-testid="dsa90-file"]', f);
  await page.waitForSelector('[data-testid="dsa90-apply"]');
  const sum = await text(page, "#dsa90-result");
  check("the summary lists the ids that are not in this course", /LC4242/.test(sum) && /LC9999/.test(sum) && /Mock interviews/.test(sum), sum.slice(0, 200));
  await page.click('[data-testid="dsa90-apply"]');
  await page.waitForFunction(() => DSA.store.data.attempts.length === 4);
  const d = await page.evaluate(() => { const d = DSA.store.data; return { att: d.attempts.map(a => [a.id, a.problem, a.outcome, a.defect, a.mode, !!a.external]), ret: d.retries.map(r => [r.problem, r.kind, r.due]), notes: Object.keys(d.notes), mocks: d.mocks.map(m => [m.date, m.legacy, m.format, m.scores.correctness]) }; });
  const want = [["dsa90-1", "P0560", "clean", null, "imported", false], ["dsa90-2", "P0034", "hinted", "off-by-one", "imported", false], ["dsa90-3", "P4242", "failed", "state-leak", "imported", true], ["dsa90-4", "CSES1068", "read", "modulo", "imported", false]];
  check("ids, outcomes (H0 clean, H2 hinted, not solved failed, H4 read), defects and external problems", JSON.stringify(d.att) === JSON.stringify(want), JSON.stringify(d.att));
  check("only pending retries are imported, as idea retries", JSON.stringify(d.ret) === JSON.stringify([["P0560", "idea", "2026-09-16"], ["P0034", "idea", "2026-09-17"]]), JSON.stringify(d.ret));
  check("problem notes and the day-30 mock (legacy rubric) are imported", d.notes.includes("P0034") && d.notes.includes("P9999") && d.mocks.length === 1 && d.mocks[0][0] === "2026-09-30" && d.mocks[0][1] === true && d.mocks[0][3] === 3, JSON.stringify([d.notes, d.mocks]));
  await page.goto(FILE + "#/progress");
  await rendered(page, "#/progress");
  check("Progress renders with the imported history", (await page.locator("main h1").count()) === 1);
  await ctx.close();
});

// ------------------------------------------------------------------ C. restore a backup on a second device (first run)
await flow("welcome restore", async () => {
  const backup = { app: "dsa-mastery", kind: "backup", version: 1, schemaVersion: 1, exported: "2027-01-10T08:00:00.000Z", data: state({ profile: { name: "Purvam", startDate: "2027-01-04" }, settings: { pace: "light", theme: "dark" }, lessons: { "m01-l1": { done: true, doneAt: "2027-01-04" } }, notes: { "m01-l1": "from the laptop" } }), drafts: { P0001: { code: "class Solution {}", at: 3 } } };
  const f = path.join(OUT, "laptop-backup.json");
  fs.writeFileSync(f, JSON.stringify(backup));
  const { ctx, page } = await open(browser, { data: null, label: "second device", width: 390, height: 844 });
  await page.goto(FILE);
  await ready(page);
  await rendered(page, "#/welcome");
  await page.setInputFiles('[data-testid="welcome-restore-file"]', f);
  await page.waitForSelector("dialog[open] .dlg-title");
  const t = await text(page, "dialog[open]");
  check("Welcome offers Replace only (nothing to merge on a new device)", /Import this backup/.test(t) && (await page.locator('dialog[open] button:has-text("Merge")').count()) === 0, t.slice(0, 120));
  await page.click('dialog[open] button:has-text("Replace")');
  await page.waitForFunction(() => DSA.store.data.profile.onboarded === true);
  await page.waitForTimeout(300);
  const r = await page.evaluate(async () => ({ hash: location.hash, pace: DSA.store.data.settings.pace, theme: document.documentElement.dataset.theme, note: DSA.store.data.notes["m01-l1"], draft: !!(await DSA.drafts.get("P0001")) }));
  check("the restored progress, settings and drafts are in place and Welcome is done", r.pace === "light" && r.theme === "dark" && r.note === "from the laptop" && r.draft && r.hash !== "#/welcome", JSON.stringify(r));
  await ctx.close();
});

finalChecks();
await finish(browser);
