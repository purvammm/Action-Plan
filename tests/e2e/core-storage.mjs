// core-storage.mjs · saving progress (brief B6) in the real build: settings survive a reload,
// debounced saves and the save on pagehide, export → reset → import (Replace and Merge) with the
// IndexedDB drafts, the one-step undo, files that cannot be imported, other localStorage keys left
// alone, blocked storage, a damaged saved state, a full quota, another tab saving, a newer schema,
// the Notes screen with its Markdown export, and the size of six months of saved progress.
// Run: node tests/e2e/core-storage.mjs   (COURSE_HTML=<file>; BROWSER=firefox)
import fs from "node:fs";
import path from "node:path";
import { launch, open, go, nav, rendered, watch, check, note, flow, finalChecks, finish, state, S, saved, text, visible, outDir, isChromium, KEY, FILE } from "./qa-lib.mjs";
import { seeded } from "./plan-seed.mjs";

const OUT = outDir("core-storage");
const browser = await launch();
const dl = async (page, click) => { const [d] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), click()]); const p = path.join(OUT, d.suggestedFilename()); await d.saveAs(p); return p; };
const banner = (page, id) => text(page, `#banners [data-banner="${id}"]`);

// ------------------------------------------------------------------ settings persist; saves are debounced and flushed on pagehide
await flow("settings", async () => {
  const { ctx, page } = await open(browser, { label: "settings" });
  await go(page, "#/settings");
  await page.check('input[name="settings.theme"][value=dark]', { force: true });
  await page.check('input[name="settings.textSize"][value=l]', { force: true });
  await page.check('input[name="settings.pace"][value=light]', { force: true }).catch(() => page.check('input[name="pace"][value=light]', { force: true }));
  await page.click("#set-rev");
  await page.waitForTimeout(450);
  await page.reload();
  await rendered(page, "#/settings");
  const prefs = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, big: document.documentElement.classList.contains("text-l"), rev: document.body.classList.contains("revision"), pace: DSA.store.data.settings.pace, route: location.hash }));
  check("theme, text size, pace and revision mode survive a reload", prefs.theme === "dark" && prefs.big && prefs.rev && prefs.pace === "light" && prefs.route === "#/settings", JSON.stringify(prefs));
  const t = await page.evaluate(async k => {
    DSA.store.update(d => { d.notes["m05-l4"] = "debounce check"; });
    const at0 = (localStorage.getItem(k) || "").includes("debounce check");
    await new Promise(r => setTimeout(r, 120));
    const at120 = (localStorage.getItem(k) || "").includes("debounce check");
    await new Promise(r => setTimeout(r, 400));
    return { at0, at120, at520: (localStorage.getItem(k) || "").includes("debounce check") };
  }, KEY);
  check("a change is saved once, about 300 ms later (debounced)", !t.at0 && !t.at120 && t.at520, JSON.stringify(t));
  await page.evaluate(() => DSA.store.update(d => { d.notes["m05-l3"] = "saved on pagehide"; }));
  await page.close({ runBeforeUnload: true });
  const p2 = await ctx.newPage();
  watch(p2, "settings 2");
  await p2.goto(FILE + "#/notes");
  await rendered(p2, "#/notes");
  check("a change made just before the tab closes is saved (pagehide)", (await p2.evaluate(() => DSA.store.data.notes["m05-l3"])) === "saved on pagehide");
  await ctx.close();
});

// ------------------------------------------------------------------ export → reset → undo; reset → import → undo
await flow("backup", async () => {
  const { ctx, page } = await open(browser, { label: "backup", data: state({ settings: { pace: "intensive", theme: "dark" } }) });
  await go(page, "#/settings");
  await page.evaluate(() => localStorage.setItem("another-course:v1", JSON.stringify({ keep: true })));
  await page.evaluate(async () => {
    await DSA.drafts.put("P0560", { code: "class Solution { /* my draft */ }", at: 1 });
    await DSA.drafts.put("P0560#six", { six: { contract: "count subarrays" }, at: 2 });
    DSA.store.update(d => {
      d.notes["m05-l4"] = "prefix[r+1] - prefix[l]";
      d.lessons["m05-l4"] = { done: true, doneAt: "2027-01-05" };
      d.attempts.push({ id: "a1", problem: "P0560", date: "2027-01-05", minutes: 30, outcome: "clean", mode: "practice", result: { source: "self" } });
      d.cards["m05-l4#0"] = { box: 1, due: "2027-01-08", reps: 1, lapses: 0, last: "2027-01-05" };
      d.quizzes.m05 = [{ at: "2027-01-05T19:00:00.000Z", score: 12, total: 15, seconds: 600, wrong: [2, 7, 9] }];
    }, { now: true });
  });
  const backupPath = await dl(page, () => page.click('[data-testid="export-backup"]'));
  const backup = JSON.parse(fs.readFileSync(backupPath, "utf8"));
  check("Export downloads a .json backup with the state and the IndexedDB drafts", /^dsa-mastery-backup-.*\.json$/.test(path.basename(backupPath)) && backup.app === "dsa-mastery" && backup.kind === "backup" && backup.schemaVersion === 1 && backup.data.notes["m05-l4"] && backup.drafts.P0560 && backup.drafts.P0560.code.includes("my draft") && backup.drafts["P0560#six"], `${path.basename(backupPath)} · ${Object.keys(backup).join(",")} · drafts ${Object.keys(backup.drafts || {}).join(",")}`);
  // reset: RESET in capitals, a backup first, then undo
  await page.click('[data-testid="reset"]');
  await page.fill('[data-testid="reset-confirm"]', "reset");
  await page.uncheck("#reset-backup");
  await page.click("dialog[open] .btn-danger");
  check("Reset refuses anything but RESET in capitals", await visible(page, "dialog[open]") && await visible(page, "#reset-confirm-err"));
  await page.fill('[data-testid="reset-confirm"]', "RESET");
  await page.check("#reset-backup");
  const resetBackup = await dl(page, () => page.click("dialog[open] .btn-danger"));
  await rendered(page, "#/welcome");
  check("Reset offers a backup first (downloaded when ticked)", JSON.parse(fs.readFileSync(resetBackup, "utf8")).data.notes["m05-l4"] === "prefix[r+1] - prefix[l]");
  const after = await page.evaluate(async () => ({ on: DSA.store.data.profile.onboarded, notes: Object.keys(DSA.store.data.notes).length, attempts: DSA.store.data.attempts.length, drafts: Object.keys(await DSA.drafts.all()).length, undo: DSA.store.undoAvailable, other: localStorage.getItem("another-course:v1") }));
  check("Reset erases the state and the drafts, opens Welcome and offers an undo", !after.on && after.notes === 0 && after.attempts === 0 && after.drafts === 0 && after.undo, JSON.stringify(after));
  check("Reset leaves other localStorage keys alone", after.other === JSON.stringify({ keep: true }), after.other);
  await page.evaluate(() => DSA.backup.undo());
  await page.waitForFunction(() => DSA.store.data.profile.onboarded === true);
  const undone = await page.evaluate(async () => ({ notes: DSA.store.data.notes["m05-l4"], draft: ((await DSA.drafts.get("P0560")) || {}).code || null, pace: DSA.store.data.settings.pace }));
  check("Undo brings back the state and the drafts after a reset", undone.notes && undone.draft && undone.pace === "intensive", JSON.stringify(undone));
  // reset again, then import the backup
  await page.evaluate(() => DSA.store.reset());
  await go(page, "#/settings");
  await page.setInputFiles('[data-testid="import-file"]', backupPath);
  await page.waitForSelector("dialog[open] .dlg-title");
  const dlg = await text(page, "dialog[open]");
  check("Import shows a summary of what the file holds before changing anything", /Import this backup/.test(dlg) && /Attempts/.test(dlg) && /Code drafts/.test(dlg) && /Replace/.test(dlg) && /Merge/.test(dlg), dlg.slice(0, 220));
  check("nothing changes while the summary is open", (await page.evaluate(() => DSA.store.data.attempts.length)) === 0);
  await page.click('dialog[open] button:has-text("Replace")');
  await page.waitForFunction(() => DSA.store.data.profile.onboarded === true);
  const restored = await page.evaluate(async () => ({ notes: DSA.store.data.notes["m05-l4"], lesson: DSA.store.data.lessons["m05-l4"], att: DSA.store.data.attempts.length, card: DSA.store.data.cards["m05-l4#0"], quiz: (DSA.store.data.quizzes.m05 || []).length, draft: (await DSA.drafts.get("P0560")) || null, six: (await DSA.drafts.get("P0560#six")) || null, pace: DSA.store.data.settings.pace, theme: DSA.store.data.settings.theme }));
  check("Replace restores everything: lessons, attempts, cards, quizzes, notes, settings and the drafts", restored.notes && restored.lesson && restored.lesson.done && restored.att === 1 && restored.card && restored.card.due === "2027-01-08" && restored.quiz === 1 && restored.draft && restored.draft.code.includes("my draft") && restored.six && restored.pace === "intensive" && restored.theme === "dark", JSON.stringify(restored).slice(0, 300));
  check("the import is saved to localStorage", ((await saved(page)) || {}).notes["m05-l4"] === "prefix[r+1] - prefix[l]");
  await page.evaluate(() => DSA.backup.undo());
  await page.waitForFunction(() => DSA.store.data.attempts.length === 0);
  check("Undo after an import goes back to the state before it", (await page.evaluate(async () => Object.keys(await DSA.drafts.all()).length)) === 0);
  check("after the undo there is nothing more to undo (one step)", !(await page.evaluate(() => DSA.store.undoAvailable)));
  await ctx.close();
});

// ------------------------------------------------------------------ merge
await flow("merge", async () => {
  const mine = state({ settings: { theme: "light", pace: "standard" }, notes: { "m05-l4": "my note" }, attempts: [{ id: "x1", problem: "P0001", date: "2027-01-06", minutes: 12, outcome: "clean", mode: "practice", result: { source: "self" } }], lessons: { "m05-l1": { done: true, doneAt: "2027-01-05" } } });
  const theirs = { app: "dsa-mastery", kind: "backup", version: 1, schemaVersion: 1, exported: "2027-01-07T10:00:00.000Z", data: state({ profile: { name: "Other" }, settings: { theme: "dark", pace: "intensive" }, notes: { "m05-l4": "their note", P0560: "seed {0: 1}" }, attempts: [{ id: "y1", problem: "P0560", date: "2027-01-06", minutes: 25, outcome: "hinted", mode: "practice", result: { source: "self" } }], lessons: { "m05-l2": { done: true, doneAt: "2027-01-06" } } }), drafts: { P0560: { code: "class Solution {}", at: 5 } } };
  const file = path.join(OUT, "merge-backup.json");
  fs.writeFileSync(file, JSON.stringify(theirs));
  const { ctx, page } = await open(browser, { label: "merge", data: mine });
  await go(page, "#/settings");
  await page.setInputFiles('[data-testid="import-file"]', file);
  await page.waitForSelector("dialog[open] .dlg-title");
  await page.click('dialog[open] button:has-text("Merge")');
  await page.waitForFunction(() => DSA.store.data.attempts.length === 2);
  const m = await page.evaluate(async () => ({ att: DSA.store.data.attempts.map(a => a.id).sort().join(), lessons: Object.keys(DSA.store.data.lessons).sort().join(), note: DSA.store.data.notes["m05-l4"], other: DSA.store.data.notes.P0560, theme: DSA.store.data.settings.theme, name: DSA.store.data.profile.name, draft: !!(await DSA.drafts.get("P0560")) }));
  check("Merge adds the file's records and keeps this browser's", m.att === "x1,y1" && m.lessons === "m05-l1,m05-l2" && m.other === "seed {0: 1}" && m.draft, JSON.stringify(m));
  check("Merge keeps both texts of a note that differs", /my note/.test(m.note) && /their note/.test(m.note), m.note);
  check("Merge keeps the current profile and settings", m.theme === "light" && m.name === "Purvam", `${m.theme} ${m.name}`);
  await ctx.close();
});

// ------------------------------------------------------------------ files that cannot be imported
await flow("bad files", async () => {
  const { ctx, page } = await open(browser, { label: "bad files" });
  await go(page, "#/settings");
  const cases = [
    ["not-json.json", "{ this is not json", /not valid JSON/i],
    ["newer.json", JSON.stringify({ app: "dsa-mastery", kind: "backup", schemaVersion: 99, data: { schemaVersion: 99 } }), /newer/i],
    ["dsa90.json", JSON.stringify({ app: "dsa90", version: 3, exported: "2026-11-30T10:00:00Z", data: { settings: {}, log: [] } }), /90-day/i],
    ["random.json", JSON.stringify({ hello: "world" }), /./]
  ];
  for (const [name, body, want] of cases) {
    const f = path.join(OUT, name); fs.writeFileSync(f, body);
    await page.setInputFiles('[data-testid="import-file"]', f);
    await page.waitForSelector("dialog[open] .dlg-title");
    const t = await text(page, "dialog[open]");
    check(`${name}: refused with a reason`, /cannot be imported/i.test(t) && want.test(t), t.slice(0, 160));
    if (name === "dsa90.json") check("a 90-day export points to the 90-day importer", await page.locator('dialog[open] button:has-text("Open the 90-day importer")').count() === 1);
    await page.click('dialog[open] button:has-text("Close")');
    await page.waitForTimeout(80);
    await page.setInputFiles('[data-testid="import-file"]', []);
  }
  check("nothing was imported", (await page.evaluate(() => DSA.store.data.profile.name)) === "Purvam" && !(await page.evaluate(() => DSA.store.undoAvailable)));
  await ctx.close();
});

// ------------------------------------------------------------------ blocked storage
await flow("blocked", async () => {
  const ctx = await browser.newContext({ acceptDownloads: true });
  await ctx.addInitScript(() => { Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("The operation is insecure.", "SecurityError"); } }); });
  const page = await ctx.newPage();
  watch(page, "blocked");
  await page.goto(FILE + "#/welcome");
  await rendered(page, "#/welcome");
  const b = await banner(page, "storage");
  check("blocked storage shows a clear banner", /Progress is not being saved/.test(b || "") && /Export a backup before you close/.test(b || ""), (b || "").slice(0, 120));
  const s = await page.evaluate(() => ({ blocked: DSA.store.blocked, ok: DSA.store.ok }));
  check("the store reports blocked and keeps working in memory", s.blocked && !s.ok, JSON.stringify(s));
  await page.fill("#w-name", "Purvam P");
  await page.check("#w-agree");
  await page.click('[data-testid="welcome-start"]');
  await rendered(page, "#/today");
  check("onboarding still works (in memory)", await page.evaluate(() => DSA.store.data.profile.onboarded && DSA.store.data.profile.name === "Purvam P"));
  check("the banner stays on other screens", /not being saved/.test((await banner(page, "storage")) || ""));
  const p = await dl(page, () => page.click('#banners [data-banner="storage"] .btn-primary'));
  check("Export backup in the banner downloads the in-memory progress", JSON.parse(fs.readFileSync(p, "utf8")).data.profile.name === "Purvam P", path.basename(p));
  await page.screenshot({ path: path.join(OUT, "blocked-banner.png") });
  await ctx.close();
});

// ------------------------------------------------------------------ damaged saved data
await flow("recovery", async () => {
  const ctx = await browser.newContext({ acceptDownloads: true });
  await ctx.addInitScript(k => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, '{"schemaVersion":1,"profile":{broken'); sessionStorage.setItem("seeded", "1"); } }, KEY);
  const page = await ctx.newPage();
  watch(page, "recovery");
  await page.goto(FILE + "#/welcome");
  await rendered(page, "#/welcome");
  check("damaged saved data shows the recovery banner", /could not be read/i.test((await banner(page, "recovery")) || ""));
  await page.evaluate(() => DSA.store.update(d => { d.profile.name = "Changed"; }));
  await page.waitForTimeout(450);
  check("the damaged text is not overwritten before a choice", (await page.evaluate(k => localStorage.getItem(k), KEY)).includes("broken"));
  const p = await dl(page, () => page.click('#banners [data-banner="recovery"] .btn-primary'));
  check("the damaged text can be downloaded", fs.readFileSync(p, "utf8").includes("broken"));
  await page.click('#banners [data-banner="recovery"] button:has-text("Start fresh")');
  await page.waitForTimeout(150);
  const a = await page.evaluate(k => ({ raw: localStorage.getItem(k), banner: !!document.querySelector('#banners [data-banner="recovery"]'), ok: DSA.store.ok }), KEY);
  check("Start fresh resumes saving", a.ok && !a.banner && a.raw.startsWith('{"schemaVersion":1'), a.raw.slice(0, 40));
  await ctx.close();
});

// ------------------------------------------------------------------ full quota
await flow("quota", async () => {
  const { ctx, page } = await open(browser, { label: "quota" });
  await go(page, "#/settings");
  await page.evaluate(() => { const orig = Storage.prototype.setItem; window.__full = true; Storage.prototype.setItem = function (k, v) { if (window.__full) throw new DOMException("Quota exceeded", "QuotaExceededError"); return orig.call(this, k, v); }; });
  await page.evaluate(() => DSA.store.set("profile.name", "Full"));
  await page.waitForTimeout(450);
  const t = await banner(page, "quota");
  check("a full quota shows a clear message with an export prompt", /Storage is full/.test(t || "") && /Export a backup/.test(t || ""), (t || "").slice(0, 120));
  await page.evaluate(() => { window.__full = false; });
  await page.click('#banners [data-banner="quota"] button:has-text("Try again")');
  await page.waitForTimeout(150);
  const ok = await page.evaluate(k => ({ ok: DSA.store.ok, name: JSON.parse(localStorage.getItem(k)).profile.name, banner: !!document.querySelector('#banners [data-banner="quota"]') }), KEY);
  check("Try again saves once space is free", ok.ok && ok.name === "Full" && !ok.banner, JSON.stringify(ok));
  await ctx.close();
});

// ------------------------------------------------------------------ another tab
await flow("two tabs", async () => {
  const { ctx, page: a } = await open(browser, { label: "tab A" });
  await go(a, "#/settings");
  await a.waitForTimeout(400);
  await a.evaluate(() => DSA.store.flush());          // A's pending save (the last route) must not land after B opens
  const b = await ctx.newPage();
  watch(b, "tab B");
  await b.goto(FILE + "#/settings");
  await rendered(b, "#/settings");
  await b.evaluate(() => DSA.store.set("profile.name", "From B", { now: true }));
  await a.waitForSelector('#banners [data-banner="external"]', { timeout: 5000 }).catch(() => null);
  const ext = await a.evaluate(() => ({ paused: DSA.store.paused, banner: !!document.querySelector('#banners [data-banner="external"]') }));
  check("a save in another tab is noticed (storage event) and offers a reload", ext.paused === "external" && ext.banner, JSON.stringify(ext));
  await a.evaluate(() => DSA.store.set("profile.name", "From A"));
  await a.waitForTimeout(450);
  check("the stale tab does not overwrite the newer data", (await a.evaluate(k => JSON.parse(localStorage.getItem(k)).profile.name, KEY)) === "From B");
  await Promise.all([a.waitForEvent("load"), a.click('#banners [data-banner="external"] .btn-primary')]);
  await rendered(a, "#/settings");
  check("Reload adopts the other tab's data", (await a.evaluate(() => DSA.store.data.profile.name)) === "From B");
  await ctx.close();
});

// ------------------------------------------------------------------ newer schema in storage
await flow("newer", async () => {
  const newer = { schemaVersion: 2, profile: { name: "Purvam", startDate: "2027-01-04", onboarded: true }, settings: { theme: "dark" }, attempts: "a-future-format", futureBank: { x: 1 } };
  const ctx = await browser.newContext({ acceptDownloads: true });
  await ctx.addInitScript(([k, s]) => { if (!sessionStorage.getItem("s")) { localStorage.setItem(k, s); sessionStorage.setItem("s", "1"); } }, [KEY, JSON.stringify(newer)]);
  const page = await ctx.newPage();
  watch(page, "newer");
  await page.goto(FILE);
  await page.waitForFunction(() => document.querySelector("main") && document.querySelector("main").hasAttribute("data-rendered"));
  check("progress saved by a newer schema shows a banner", /older than your saved progress/.test((await banner(page, "newer")) || ""));
  await page.evaluate(() => DSA.store.set("profile.name", "Changed"));
  await page.waitForTimeout(450);
  const kept = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  check("it is never overwritten", kept.schemaVersion === 2 && kept.profile.name === "Purvam" && kept.attempts === "a-future-format", JSON.stringify(kept).slice(0, 100));
  const p = await dl(page, () => page.click('#banners [data-banner="newer"] button'));
  const b = JSON.parse(fs.readFileSync(p, "utf8"));
  check("its export keeps the unknown fields", b.data.futureBank && b.data.futureBank.x === 1, JSON.stringify(b.data).slice(0, 100));
  await ctx.close();
});

// ------------------------------------------------------------------ notes and the Markdown export
await flow("notes", async () => {
  const { ctx, page } = await open(browser, { label: "notes" });
  await go(page, "#/notes");
  await page.evaluate(() => { DSA.store.update(d => { d.notes["m05-l4"] = "Inclusive range: prefix[r + 1] - prefix[l]"; d.notes.P0560 = "Seed {0: 1}; query before insert."; d.daily["2027-01-05"] = { minutes: 60, note: "Two problems, one hint." }; }, { now: true }); DSA.router.refresh(); });
  await page.waitForSelector(".note-card");
  check("Notes lists every note with a link back", (await page.locator(".note-card").count()) === 3 && (await page.locator('.note-card a[href="#/learn/m05/m05-l4"]').count()) === 1);
  await page.fill('[data-testid="notes-search"]', "insert");
  await page.waitForTimeout(200);
  check("the notes search filters and marks the match", (await page.locator(".note-card").count()) === 1 && (await page.innerHTML(".note-card")).includes("<mark>insert</mark>"));
  const p = await dl(page, () => page.click('[data-act="md"]'));
  const md = fs.readFileSync(p, "utf8");
  check("notes export as Markdown", md.startsWith("# Notes") && md.includes("## Lessons") && md.includes("Prefix sums") && md.includes("## End-of-day notes"), md.split("\n").slice(0, 5).join(" | "));
  await ctx.close();
});

// ------------------------------------------------------------------ drafts in IndexedDB
await flow("drafts", async () => {
  const { ctx, page } = await open(browser, { label: "drafts" });
  await go(page, "#/problem/P0704");
  await page.waitForSelector('[data-testid="editor"] textarea');
  await page.locator('[data-testid="editor"] textarea').fill("class Solution { int search(int[] a, int t) { return -1; } }");
  await page.waitForTimeout(700);
  await page.reload();
  await rendered(page, "#/problem/P0704");
  await page.waitForSelector('[data-testid="editor"] textarea');
  const d = await page.evaluate(async () => ({ persistent: DSA.drafts.persistent, stored: ((await DSA.drafts.get("P0704")) || {}).code || "", inLS: (localStorage.getItem("dsa-mastery:v1") || "").includes("int search(int[] a") }));
  check("a code draft is kept in IndexedDB and comes back after a reload", d.persistent === true && d.stored.includes("return -1") && (await page.inputValue('[data-testid="editor"] textarea')).includes("return -1"), JSON.stringify(d));
  check("code drafts are not copied into localStorage", !d.inLS);
  await ctx.close();
});

// ------------------------------------------------------------------ size of months of progress
await flow("size", async () => {
  const big = seeded({ weeks: 26 });
  const { ctx, page } = await open(browser, { label: "size", data: big, time: "2027-07-06T19:00:00" });
  await go(page, "#/progress");
  const bytes = await page.evaluate(k => { DSA.store.save(); return (localStorage.getItem(k) || "").length; }, KEY);
  const n = big.attempts.length;
  check(`six months of realistic progress (${n} attempts, ${big.retries.length} retries) saves in well under 500 KB`, bytes > 0 && bytes < 500 * 1024, `${(bytes / 1024).toFixed(1)} KB`);
  note(`26 weeks of seeded progress: ${(bytes / 1024).toFixed(1)} KB in localStorage`);
  await ctx.close();
});

finalChecks();
await finish(browser);
