// widgets.mjs · the visualisers in the real build (#/dev/widgets and the lessons):
//   1. every engine (110) mounts with one sample from practice/widgets/samples.json and draws every
//      step: the highlighted Java line is the step's line, one variables row per variable, a
//      non-empty stage with a text description, no error box, and no page-level sideways scrolling
//      at 360 px at any step;
//   2. one engine per family (14): the whole prediction flow with the keyboard only (a wrong answer
//      on purpose), the onEvent log and the end score;
//   3. one engine per family: the print snapshot (one table row per step; only the widget prints);
//   4. reduced motion from the setting and from the system, and motion when it is on;
//   5. the input editor: friendly errors for bad input, loose JSON accepted, a bad starting input;
//   6. axe-core on one engine per family, light and dark, at 1280 and 360 px (question, feedback,
//      editor open);
//   7. ?all=1 mounts every engine on one page; every lesson's trace visualiser mounts without error;
//   8. at 360 px: DP tables keep the current and the asked cell in view; a wide stage scrolls in its
//      own focusable region with the arrow keys without stepping the trace.
// Run: node tests/e2e/widgets.mjs   (COURSE_HTML=<file>; BROWSER=firefox)
import fs from "node:fs";
import path from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { launch, open, go, rendered, check, note, flow, finalChecks, finish, state, ROOT, hOverflow } from "./qa-lib.mjs";

const samples = JSON.parse(fs.readFileSync(path.join(ROOT, "practice/widgets/samples.json"), "utf8"));
const KEYS = Object.keys(samples).sort();
const FAMILIES = [...new Set(KEYS.map(k => k.split("/")[0]))];
const ONE = FAMILIES.map(f => KEYS.find(k => k.startsWith(f + "/")));       // one engine per family
const browser = await launch();
const learner = settings => state({ settings: Object.assign({ theme: "light", motion: "full" }, settings) });
async function openEngine(page, key, query = "") {
  const hash = "#/dev/widgets?e=" + key + query;
  await page.goto(page.base + hash);
  await rendered(page, hash);
  await page.waitForSelector(".wg .wg-stage");
}

// ------------------------------------------------------------------ 1. every engine, every step
await flow("every engine", async () => {
  const { ctx, page } = await open(browser, { width: 360, height: 800, data: learner({ motion: "reduce" }), label: "engines 360" });
  const bad = [];
  let steps = 0;
  for (const key of KEYS) {
    await openEngine(page, key, "&mode=explore");
    const r = await page.evaluate(input => {
      const h = window.__dwHandles[0];
      if (!h.setInput(input)) return { error: "setInput refused: " + ((document.querySelector(".wg-error") || {}).textContent || "") };
      const out = { n: h.steps.length, problems: [], worst: 0 };
      for (let i = 0; i < h.steps.length; i++) {
        h.go(i);
        const s = h.steps[i];
        const cur = document.querySelector(".wg-line.is-current");
        const line = cur ? +cur.getAttribute("data-n") : null;
        const nv = Object.keys(s.vars || {}).length;
        const rows = document.querySelectorAll(".wg-vars-table tbody tr th").length;
        const view = document.querySelector(".wg-view");
        const desc = document.querySelector(".wg-stage-desc");
        if (line !== s.line) out.problems.push(`step ${i + 1}: line ${line} instead of ${s.line}`);
        if (nv && rows !== nv) out.problems.push(`step ${i + 1}: ${rows} variable rows for ${nv} variables`);
        if (!view || !view.innerHTML.trim() || /could not be drawn/.test(view.textContent)) out.problems.push(`step ${i + 1}: empty stage`);
        if (!desc || !desc.textContent.trim()) out.problems.push(`step ${i + 1}: no text description`);
        out.worst = Math.max(out.worst, document.documentElement.scrollWidth - document.documentElement.clientWidth);
      }
      const err = document.querySelector(".wg-error");
      if (err && !err.hidden) out.problems.push("error box: " + err.textContent);
      return out;
    }, samples[key][0].input);
    steps += r.n || 0;
    if (r.error || r.problems.length || !r.n) bad.push(`${key}: ${r.error || r.problems.slice(0, 2).join("; ") || "no steps"}`);
    if (r.worst > 0) bad.push(`${key}: the page scrolls sideways by ${r.worst}px at 360 px`);
  }
  check(`all ${KEYS.length} engines draw every step of a sample (${steps} steps): line, variables, stage, description, no sideways scrolling at 360 px`, bad.length === 0, bad.slice(0, 6).join(" | "));
  await ctx.close();
});

// ------------------------------------------------------------------ 2. keyboard-only prediction flow
async function keyboardFlow(page, key, wrongAt) {
  await openEngine(page, key);
  const steps = await page.evaluate(() => window.__dwHandles[0].steps.map(s => ({ ask: s.ask })));
  await page.evaluate(() => { window.__dwEvents.length = 0; if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
  let tabs = 0, inBox = false;
  for (; tabs < 300 && !inBox; tabs++) { await page.keyboard.press("Tab"); inBox = await page.evaluate(() => !!document.activeElement && document.activeElement.matches(".wg-ask input")); }
  if (!inBox) return { ok: false, why: "Tab never reached the first question" };
  let wrong = 0;
  for (let k = 1; k < steps.length; k++) {
    const a = steps[k].ask, correct = k !== wrongAt;
    const f = await page.evaluate(() => document.activeElement && (document.activeElement.matches(".wg-ask input") ? document.activeElement.type : document.activeElement.getAttribute("data-testid") || document.activeElement.tagName));
    if (f !== "radio" && f !== "text") return { ok: false, why: `step ${k + 1}: focus is on ${f}, not on the question` };
    if (a.kind === "choice") {
      const right = a.options.indexOf(a.answer), j = correct ? right : (right + 1) % a.options.length;
      await page.keyboard.press("Space");
      for (let i = 0; i < j; i++) await page.keyboard.press("ArrowDown");
    } else await page.keyboard.type(correct ? String(a.answer) : a.kind === "number" ? String(Number(a.answer) + 1) : "zz");
    await page.keyboard.press("Enter");
    if (!correct) wrong++;
    const fb = await page.evaluate(() => { const x = document.querySelector('[data-testid="widget-feedback"]'); return x ? x.textContent : ""; });
    if (correct ? !/Right/.test(fb) : !/Not quite/.test(fb)) return { ok: false, why: `step ${k + 1} (${a.kind}): feedback "${fb.slice(0, 80)}"` };
    if (k < steps.length - 1) {
      const onNext = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("data-testid"));
      if (onNext !== "widget-next") return { ok: false, why: `step ${k + 1}: focus went to ${onNext}, not Next` };
      await page.keyboard.press("ArrowRight");
    }
  }
  const ev = await page.evaluate(() => window.__dwEvents.map(e => ({ type: e.type, right: e.right, wrong: e.wrong, total: e.total })));
  const preds = ev.filter(e => e.type === "prediction").length, done = ev.find(e => e.type === "complete");
  const ok = preds === steps.length - 1 && done && done.total === steps.length - 1 && done.wrong === wrong;
  return { ok, why: ok ? `${steps.length - 1} predictions` : JSON.stringify({ preds, done, steps: steps.length }) };
}
await flow("keyboard", async () => {
  const { ctx, page } = await open(browser, { width: 1280, height: 900, data: learner({ motion: "reduce" }), label: "keyboard" });
  for (const key of ONE) {
    const r = await keyboardFlow(page, key, 2);
    check(`${key}: the whole prediction flow with the keyboard only, one wrong answer on purpose`, r.ok, r.why);
  }
  await openEngine(page, ONE[0]);
  await page.focus('[data-testid="widget-mode-explore"]');
  await page.keyboard.press("Space");
  check("Explore mode is reachable with the keyboard, and ← → step through", (await page.evaluate(() => window.__dwHandles[0].state().mode)) === "explore");
  await page.focus('[data-testid="widget-next"]');
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  check("→ → ← lands on step 2", (await page.evaluate(() => window.__dwHandles[0].state().index)) === 1);
  await ctx.close();
});

// ------------------------------------------------------------------ 3. print snapshot
await flow("print", async () => {
  const { ctx, page } = await open(browser, { width: 1280, height: 900, data: learner({ motion: "reduce" }), label: "print" });
  for (const key of ONE) {
    await openEngine(page, key, "&mode=explore");
    await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
    await page.click('[data-testid="widget-print"]');
    await page.emulateMedia({ media: "print" });
    const r = await page.evaluate(() => {
      const t = document.querySelector(".wg .wg-print-table");
      const vis = el => !!el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
      return { printed: window.__printed, rows: t ? t.querySelectorAll("tbody tr").length : 0, steps: window.__dwHandles[0].steps.length, table: vis(t), live: vis(document.querySelector(".wg .wg-live")), nav: vis(document.querySelector(".sidebar")), events: vis(document.querySelector('[data-testid="devwidgets-events"]')) };
    });
    await page.emulateMedia({ media: "screen" });
    check(`${key}: Print snapshot prints one row per step and nothing else`, r.printed === 1 && r.rows === r.steps && r.table && !r.live && !r.nav && !r.events, JSON.stringify(r));
  }
  await ctx.close();
});

// ------------------------------------------------------------------ 4. motion
await flow("motion", async () => {
  const probe = async (o, label) => {
    const { ctx, page } = await open(browser, Object.assign({ width: 1280, height: 900, label }, o));
    const out = {};
    for (const key of ["recursion/fib", "linked-list/reverse", "heap/insert"]) {
      await openEngine(page, key, "&mode=explore");
      await page.click('[data-testid="widget-next"]');
      await page.click('[data-testid="widget-next"]');
      out[key] = await page.evaluate(() => ({ reduced: document.querySelector(".wg").classList.contains("wg-reduced"), anims: document.querySelector(".wg").getAnimations({ subtree: true }).length }));
    }
    await ctx.close();
    return out;
  };
  const setting = await probe({ data: learner({ motion: "reduce" }) }, "motion=reduce");
  const system = await probe({ data: learner({ motion: "system" }), reducedMotion: "reduce" }, "prefers-reduced-motion");
  const full = await probe({ data: learner({ motion: "full" }) }, "motion=full");
  for (const key of Object.keys(setting)) {
    check(`${key}: no animation with the reduced-motion setting`, setting[key].reduced && setting[key].anims === 0, JSON.stringify(setting[key]));
    check(`${key}: no animation under prefers-reduced-motion`, system[key].reduced && system[key].anims === 0, JSON.stringify(system[key]));
    check(`${key}: the step animates when motion is on`, !full[key].reduced, JSON.stringify(full[key]));
  }
});

// ------------------------------------------------------------------ 5. the input editor
await flow("input editor", async () => {
  const { ctx, page } = await open(browser, { width: 1280, height: 900, data: learner({ motion: "reduce" }), label: "input editor" });
  await openEngine(page, "binary-search/lower-bound");
  await page.click('[data-testid="widget-edit"]');
  check("Edit input opens the form and focuses the first field", (await page.evaluate(() => document.activeElement && document.activeElement.name)) === "nums");
  const tryInput = async (name, value) => { await page.fill(`.wg-editor input[name="${name}"]`, value); await page.click('[data-testid="widget-apply"]'); return ((await page.textContent(".wg-editor").catch(() => "")) || "").replace(/\s+/g, " "); };
  check("an unsorted array gets a friendly error", /must be sorted from smallest to largest \(5 comes before 3\)/.test(await tryInput("nums", "5, 3, 9")));
  check("a typo gets a friendly error", /"x" is not a number/.test(await tryInput("nums", "1, 2, x")));
  check("too many values are refused", /at most 16 values/.test(await tryInput("nums", Array.from({ length: 30 }, (_, i) => i).join(", "))));
  await page.fill('.wg-editor input[name="nums"]', "1, 3, 3, 5, 8");
  await page.fill('.wg-editor input[name="target"]', "4");
  await page.click('[data-testid="widget-apply"]');
  const st = await page.evaluate(() => window.__dwHandles[0].state());
  check("a valid input replaces the trace", JSON.stringify(st.input) === JSON.stringify({ nums: [1, 3, 3, 5, 8], target: 4 }) && st.index === 0, JSON.stringify(st.input));
  await openEngine(page, "array/difference-array");
  await page.click('[data-testid="widget-edit"]');
  check("the engine's own check explains a bad range", /needs 0 <= l <= r < n/.test(await tryInput("updates", "[[0, 2, 5], [1, 9, 3]]")));
  await tryInput("updates", "[[0, 2, 5], [1, 3, -2],]");
  check("loose JSON (a trailing comma) is accepted", await page.evaluate(() => window.__dwHandles[0].state().input.updates.length === 2));
  const hash = "#/dev/widgets?e=binary-search/rotated&input=" + encodeURIComponent("{ nums: [3, 1, 2, 0], target: 1 }");
  await page.goto(page.base + hash);
  await rendered(page, hash);
  check("an invalid starting input explains itself", /sorted list rotated once/.test(((await page.textContent(".wg-error").catch(() => "")) || "")));
  await ctx.close();
});

// ------------------------------------------------------------------ 6. axe-core
await flow("axe", async () => {
  const found = [];
  let scans = 0;
  for (const theme of ["light", "dark"]) for (const width of [1280, 360]) {
    const tag = `${theme} ${width}`;
    const { ctx, page } = await open(browser, { width, height: 900, data: learner({ theme, motion: "reduce" }), label: `axe ${tag}` });
    for (const key of ONE) {
      await openEngine(page, key);
      const scan = async st => { const res = await new AxeBuilder({ page }).include(".wg").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); scans++; for (const v of res.violations) found.push(`${tag} ${key} ${st}: [${v.impact}] ${v.id} · ${v.nodes.slice(0, 2).map(n => n.target.join(" ")).join(" | ")}`); };
      await scan("question");
      const a = await page.evaluate(() => window.__dwHandles[0].steps[1] && window.__dwHandles[0].steps[1].ask);
      if (a) {
        if (a.kind === "choice") await page.locator(".wg-choice").nth(a.options.indexOf(a.answer)).click();
        else await page.fill('[data-testid="widget-answer"]', String(a.answer));
        await page.click('[data-testid="widget-check"]');
        await scan("feedback");
      }
      await page.click('[data-testid="widget-edit"]');
      await scan("editor open");
    }
    await ctx.close();
  }
  for (const f of found) console.log("  " + f);
  check(`axe-core: no WCAG 2.2 A/AA violations in ${scans} scans of ${ONE.length} engines (both themes, 1280 and 360 px)`, found.length === 0, `${found.length} violations`);
});

// ------------------------------------------------------------------ 7. all on one page; every lesson's visualiser
await flow("all and lessons", async () => {
  const { ctx, page } = await open(browser, { width: 1280, height: 900, data: learner({ motion: "reduce" }), label: "lessons" });
  await go(page, "#/dev/widgets?all=1");
  const n = await page.evaluate(() => ({ wg: document.querySelectorAll(".wg").length, h1: document.querySelectorAll("h1").length, err: [...document.querySelectorAll(".wg-error")].filter(e => !e.hidden).length }));
  check(`?all=1 mounts all ${KEYS.length} engines on one page with one h1`, n.wg === KEYS.length && n.h1 === 1 && n.err === 0, JSON.stringify(n));
  const lessons = await page.evaluate(() => Object.values(DSA.C.modules).flatMap(m => Object.keys(m.lessons).map(lid => ({ mid: m.id || lid.split("-")[0], lid, trace: !!(m.lessons[lid].trace && m.lessons[lid].trace.engine) }))));
  const bad = [], times = [];
  let traced = 0;
  for (const l of lessons) {
    const hash = `#/learn/${l.mid}/${l.lid}`;
    times.push([l.lid, await page.evaluate(async h => { const t0 = performance.now(); location.hash = h; await new Promise(res => { const f = () => (document.querySelector("main").getAttribute("data-rendered") === h ? res() : requestAnimationFrame(f)); f(); }); await new Promise(r => requestAnimationFrame(() => r())); return Math.round(performance.now() - t0); }, hash)]);
    await rendered(page, hash);
    const r = await page.evaluate(() => {
      const w = document.querySelector('[data-testid="trace-widget"]');
      return { h1: document.querySelectorAll("main h1").length, widget: !!w, stage: !!(w && w.querySelector(".wg-stage")), err: !!(w && [...w.querySelectorAll(".wg-error")].some(e => !e.hidden)) };
    });
    if (r.h1 !== 1) bad.push(`${l.lid}: ${r.h1} h1`);
    if (l.trace) { traced++; if (!r.widget || !r.stage || r.err) bad.push(`${l.lid}: trace widget ${JSON.stringify(r)}`); }
  }
  check(`all ${lessons.length} lessons render; the ${traced} lessons with a trace mount their visualiser without an error`, bad.length === 0 && lessons.length === 127, bad.slice(0, 6).join(" | "));
  times.sort((a, b) => b[1] - a[1]);
  const med = times[Math.floor(times.length / 2)][1];
  note(`opening a lesson (hash change to the next frame): median ${med} ms, slowest ${times.slice(0, 3).map(([id, ms]) => `${id} ${ms} ms`).join(", ")}; ${times.filter(t => t[1] >= 100).length} of ${times.length} at 100 ms or more`);
  check(`opening a lesson takes under 100 ms for the median lesson (${med} ms)`, med < 100);
  await ctx.close();
});

// ------------------------------------------------------------------ 8. phone scroll boxes (360 px)
await flow("phone scroll boxes", async () => {
  const { ctx, page } = await open(browser, { width: 360, height: 800, data: learner({ motion: "reduce" }), label: "scroll boxes 360" });
  let states = 0;
  const out = [];
  for (const key of ["dp/edit-distance", "dp/lcs", "dp/knapsack", "dp/lis", "dp/bitmask-paths", "dp/word-break"].filter(k => KEYS.includes(k))) {
    await openEngine(page, key);
    const n = await page.evaluate(() => window.__dwHandles[0].steps.length);
    for (let k = 1; k < n - 1; k++) {
      const r = await page.evaluate(async k => {
        const h = window.__dwHandles[0]; h.go(k);
        await new Promise(res => setTimeout(res, 0));
        const inView = sel => { const el = document.querySelector(".wg-view " + sel); if (!el) return null; const box = el.closest(".wg-scroll"); if (!box) return null; const a = el.getBoundingClientRect(), bx = box.getBoundingClientRect(); return a.left >= bx.left - 2 && a.right <= bx.right + 2; };
        const focus = inView(".dp-focus");
        document.querySelector('[data-testid="widget-next"]').click();
        await new Promise(res => setTimeout(res, 0));
        return { focus, target: document.querySelector(".wg .wg-ask") ? inView(".dp-target") : null };
      }, k);
      states++;
      if (r.focus === false || r.target === false) out.push(`${key} step ${k + 1} ${JSON.stringify(r)}`);
    }
  }
  check(`DP tables at 360 px: the filled cell and the asked cell stay inside the scroll box (${states} states)`, states > 0 && out.length === 0, out.slice(0, 4).join(" | "));
  const inputs = { "recursion/fib": { n: 6, memo: false }, "array/trap-two-pointers": { height: [4, 2, 0, 3, 2, 5, 1, 3, 2, 4, 1, 2] } };
  for (const [key, input] of Object.entries(inputs).filter(([k]) => KEYS.includes(k))) {
    const hash = "#/dev/widgets?e=" + key + "&mode=explore&input=" + encodeURIComponent(JSON.stringify(input));
    await page.goto(page.base + hash);
    await rendered(page, hash);
    await page.waitForSelector(".wg .wg-stage");
    await page.click('[data-testid="widget-next"]');
    const box = page.locator(".wg-view [data-wg-scroll][tabindex='0']").first();
    if (!(await box.count())) { check(`${key}: a wide stage gets its own scroll box at 360 px`, false); continue; }
    await box.focus();
    const before = await page.evaluate(() => ({ i: window.__dwHandles[0].state().index, x: document.activeElement.scrollLeft, role: document.activeElement.getAttribute("role"), label: document.activeElement.getAttribute("aria-label") }));
    for (const k of ["ArrowRight", "ArrowRight", "ArrowLeft", "ArrowRight"]) await page.keyboard.press(k);
    await page.waitForTimeout(150);
    const after = await page.evaluate(() => ({ i: window.__dwHandles[0].state().index, x: document.activeElement.scrollLeft }));
    check(`${key}: a focused scroll box (a labelled region) scrolls with the arrow keys and does not change the step`, before.role === "region" && !!before.label && after.i === before.i && after.x !== before.x, JSON.stringify({ before, after }));
    await page.focus('[data-testid="widget-next"]');
    await page.keyboard.press("ArrowRight");
    check(`${key}: → on Next still steps`, (await page.evaluate(() => window.__dwHandles[0].state().index)) === after.i + 1);
  }
  await ctx.close();
});

finalChecks();
await finish(browser);
