// problem-editor.mjs · the code editor and the speed of the practice screens, on the real build:
//   the editor (Tab and Shift+Tab, auto-indent, closing braces, bracket matching that skips strings
//   and comments, the Esc-then-Tab way out, no autocorrect, the overlay lined up with the textarea,
//   undo, the API, 16 px on phones so iPhone Safari does not zoom), a keystroke on a 300-line file,
//   a keyboard-only problem attempt and bank search, and the render time of every problem page and
//   of the bank (interactions under 100 ms).
// Run: node tests/e2e/problem-editor.mjs   (COURSE_HTML=<file>)
import { launch, open, go, nav, rendered, check, note, flow, finalChecks, finish, state, S, text, visible, tabTo, focusRing, isChromium } from "./qa-lib.mjs";

const browser = await launch();
const learner = () => state({ profile: { startDate: "2026-12-21", integrityAt: "2026-12-21" } });

// ===================================================================== the editor
await flow("editor", async () => {
  const { ctx, page } = await open(browser, { data: learner(), label: "editor" });
  await go(page, "#/problem/P0704");
  await page.waitForSelector('[data-testid="editor"] textarea');
  const ta = page.locator('[data-testid="editor"] textarea');
  const val = () => ta.inputValue();
  const sel = () => page.evaluate(() => { const t = document.querySelector('[data-testid="editor"] textarea'); return [t.selectionStart, t.selectionEnd]; });
  const setText = (t, caret) => page.evaluate(([t, c]) => { const el = document.querySelector('[data-testid="editor"] textarea'); el.value = t; el.dispatchEvent(new Event("input")); el.focus(); el.setSelectionRange(c, c); }, [t, caret == null ? t.length : caret]);
  await setText("int a;", 0);
  await page.keyboard.press("Tab");
  check("E1 Tab inserts four spaces at the caret", (await val()) === "    int a;" && (await sel())[0] === 4);
  await page.keyboard.press("Shift+Tab");
  check("E2 Shift+Tab outdents the line", (await val()) === "int a;");
  await setText("a;\nb;\nc;", 0);
  await page.evaluate(() => document.querySelector('[data-testid="editor"] textarea').setSelectionRange(0, 7));
  await page.keyboard.press("Tab");
  check("E3 Tab indents every selected line", (await val()) === "    a;\n    b;\n    c;", JSON.stringify(await val()));
  await page.keyboard.press("Shift+Tab");
  check("E4 Shift+Tab outdents every selected line", (await val()) === "a;\nb;\nc;", JSON.stringify(await val()));
  await page.keyboard.press("Control+z");
  check("E5 Ctrl+Z undoes an indentation (the native undo stack)", (await val()) === "    a;\n    b;\n    c;", JSON.stringify(await val()));
  await setText("class A {\n    void f() {");
  await page.keyboard.press("Enter");
  check("E6 Enter after { indents one level deeper", (await val()).endsWith("void f() {\n        "), JSON.stringify(await val()));
  await setText("    if (x) {}", 12);
  await page.keyboard.press("Enter");
  check("E7 Enter between { and } puts } on its own line", (await val()) === "    if (x) {\n        \n    }" && (await sel())[0] === 21, JSON.stringify(await val()));
  await setText("    int b;", 10);
  await page.keyboard.press("Enter");
  check("E8 Enter keeps the line's indentation", (await val()) === "    int b;\n    ");
  await setText("class A {\n    void f() {\n        x();\n        ");
  await page.keyboard.type("}");
  check("E9 typing } on a blank line lines it up with its opening line", (await val()).endsWith("        x();\n    }"), JSON.stringify(await val()));
  await setText('int f(int[] a) { return a[0]; } // ( "{"', 14);
  await page.waitForTimeout(40);
  check("E10 the bracket before the caret and its partner are highlighted", (await page.evaluate(() => [...document.querySelectorAll(".ed-hl .ed-br")].map(e => e.textContent).join(""))) === "()");
  await page.evaluate(() => document.querySelector('[data-testid="editor"] textarea').setSelectionRange(16, 16));
  await page.waitForTimeout(40);
  check("E11 braces match across the body, skipping brackets in strings and comments", (await page.locator(".ed-hl .ed-br").count()) === 2 && (await page.locator(".ed-hl .ed-br-bad").count()) === 0);
  await setText("int f() { (", 11);
  await page.waitForTimeout(40);
  check("E12 an unmatched bracket is marked", (await page.locator(".ed-hl .ed-br-bad").count()) === 1);
  check("E13 highlighting uses the shared token classes", (await page.locator(".ed-hl .tok-kw").count()) >= 1);
  await setText("x", 1);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  const ann = await text(page, "#announcer");
  await page.keyboard.press("Tab");
  check("E14 Esc then Tab moves focus out of the editor, and that is announced", await page.evaluate(() => !document.activeElement.classList.contains("ed-input")) && /Tab now moves focus out of the editor/.test(ann || ""), ann);
  await ta.focus();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Shift+Tab");
  check("E15 Esc then Shift+Tab moves focus backwards", await page.evaluate(() => !document.activeElement.classList.contains("ed-input")));
  await ta.focus();
  await page.keyboard.press("Escape");
  await page.keyboard.press("a");
  await page.keyboard.press("Tab");
  check("E16 any other key cancels the escape: Tab indents again", await page.evaluate(() => document.activeElement.classList.contains("ed-input")));
  const attrs = await ta.evaluate(t => [t.getAttribute("autocomplete"), t.getAttribute("autocorrect"), t.getAttribute("autocapitalize"), t.spellcheck]);
  check("E17 no autocomplete, autocorrect, capitalisation or spellcheck", attrs.join() === "off,off,none,false", attrs.join());
  const metrics = await page.evaluate(() => {
    const t = document.querySelector(".ed-input"), p = document.querySelector(".ed-hl"), ct = getComputedStyle(t), cp = getComputedStyle(p);
    const bt = t.getBoundingClientRect(), bp = p.getBoundingClientRect();
    return { same: ["fontFamily", "fontSize", "lineHeight", "paddingTop", "paddingLeft", "tabSize", "letterSpacing", "whiteSpace"].every(k => ct[k] === cp[k]), dw: Math.abs(bt.width - bp.width), dh: Math.abs(bt.height - bp.height) };
  });
  check("E18 the textarea and the highlight layer share every text metric and box", metrics.same && metrics.dw < 1 && metrics.dh < 1, JSON.stringify(metrics));
  // a 300-line file
  const big = Array.from({ length: 300 }, (_, i) => i % 10 === 0 ? `    // section ${i}: "a string with (brackets) {}"` : `    int v${i} = nums[${i}] + map.getOrDefault(key - ${i}, 0); // value ${i}`).join("\n");
  await setText("class Solution {\n" + big + "\n}\n", 20);
  const perf = await page.evaluate(() => {
    const t = document.querySelector('[data-testid="editor"] textarea'), times = [];
    for (let i = 0; i < 60; i++) { const at = 40 + i * 97; t.setSelectionRange(at, at); const t0 = performance.now(); t.setRangeText("x", at, at, "end"); t.dispatchEvent(new Event("input")); times.push(performance.now() - t0); }
    times.sort((a, b) => a - b);
    return { median: +times[30].toFixed(2), p95: +times[57].toFixed(2), max: +times[59].toFixed(2) };
  });
  check("E19 a keystroke on a 300-line file takes well under a frame (p95 under 16 ms)", perf.p95 < 16, JSON.stringify(perf) + " ms");
  check("E20 the gutter numbers every line", (await page.textContent(".ed-gutter")).trim().split("\n").length >= 302);
  const ro = await page.evaluate(() => {
    const host = document.createElement("div"); document.querySelector("main").appendChild(host);
    const ed = DSA.editor.mount(host, { value: "class A {}", readOnly: true, label: "Read only" });
    const r = { readOnly: ed.textarea.readOnly };
    ed.setReadOnly(false); ed.setBlockPaste(true); r.note = !host.querySelector(".ed-paste").hidden;
    ed.setValue("x\ny"); r.lines = host.querySelector(".ed-gutter").textContent.trim().split("\n").length;
    ed.destroy(); r.gone = !host.querySelector(".ed"); host.remove();
    return r;
  });
  check("E21 the editor API: readOnly, setBlockPaste, setValue, destroy", ro.readOnly && ro.note && ro.lines === 2 && ro.gone, JSON.stringify(ro));
  await ctx.close();
  const { ctx: c2, page: ph } = await open(browser, { width: 390, height: 844, data: learner(), label: "phone editor" });
  await go(ph, "#/problem/P0560");
  await ph.waitForSelector('[data-testid="editor"] textarea');
  await ph.evaluate(() => DSA.store.set("settings.textSize", "s"));
  await ph.waitForTimeout(100);
  const small = await ph.evaluate(() => [...document.querySelectorAll("main input:not([type=checkbox]):not([type=radio]), main select, main textarea")].filter(e => e.offsetParent).map(e => [e.id || e.className, parseFloat(getComputedStyle(e).fontSize)]).filter(([, s]) => s < 16));
  check("E22 on a phone every field is at least 16 px, even at text size S (no zoom on focus)", small.length === 0, JSON.stringify(small));
  await go(ph, "#/problems");
  const small2 = await ph.evaluate(() => [...document.querySelectorAll("main input, main select")].filter(e => e.offsetParent && !/checkbox|radio/.test(e.type)).map(e => [e.id, parseFloat(getComputedStyle(e).fontSize)]).filter(([, s]) => s < 16));
  check("E23 the bank's fields too", small2.length === 0, JSON.stringify(small2));
  await c2.close();
});

// ===================================================================== keyboard only
await flow("keyboard attempt", async () => {
  const { ctx, page } = await open(browser, { data: learner(), time: "2026-12-22T19:00:00", label: "keyboard" });
  await go(page, "#/problem/P0001");
  const answer = await page.evaluate(() => DSA.C.problems.P0001.handExample.answer);
  await tabTo(page, "#gate-answer");
  check("K1 Tab reaches the hand-example answer", true);
  await page.keyboard.type(String(answer));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(60);
  check("K2 Enter submits the hand example", (await page.evaluate(() => DSA.store.data.problems.P0001.gate.ok)) === true);
  await tabTo(page, '[data-testid="attempt-start"]');
  await page.keyboard.press("Enter");
  check("K3 Tab and Enter start the attempt", !!(await page.evaluate(() => DSA.store.data.problems.P0001.live)));
  check("K4 the focused button shows a focus ring", await focusRing(page));
  await page.clock.fastForward("20:05");
  await page.waitForTimeout(100);
  await tabTo(page, '[data-testid="hint-offer"] [data-stage]', { back: true }).catch(() => tabTo(page, '[data-testid="hint-offer"] [data-stage]'));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(60);
  check("K5 a stage in the hint offer is reachable and Enter shows hint 1", (await page.evaluate(() => DSA.store.data.problems.P0001.live.level)) === 1);
  for (let i = 0; i < 300 && !(await page.evaluate(() => document.activeElement.classList.contains("ed-input"))); i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Control+a");
  await page.keyboard.type("class Solution {\npublic int[] twoSum(int[] nums, int target) {\nreturn new int[0];\n}\n}");
  const code = await page.locator('[data-testid="editor"] textarea').inputValue();
  check("K6 typing in the editor indents and lines up braces by itself", code === "class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        return new int[0];\n    }\n}", JSON.stringify(code));
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  check("K7 Esc then Tab leaves the editor", !(await page.evaluate(() => document.activeElement.classList.contains("ed-input"))));
  await tabTo(page, '[data-testid="attempt-finish"]', { back: true });
  await page.keyboard.press("Enter");
  await page.waitForTimeout(100);
  check("K8 Finish moves focus into the debrief form", await page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('[data-testid="debrief-form"]')), await page.evaluate(() => document.activeElement.id || document.activeElement.tagName));
  await tabTo(page, 'input[name="outcome"]:checked');
  await page.keyboard.press("ArrowDown");
  check("K9 the arrow keys choose the outcome", (await page.evaluate(() => document.querySelector('input[name="outcome"]:checked').value)) === "read");
  await page.keyboard.press("ArrowUp");
  await tabTo(page, '[data-testid="debrief-save"]');
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-testid="debrief-saved"]');
  check("K10 Enter on Save records the attempt and focus moves to the summary", await page.evaluate(() => document.activeElement && document.activeElement.matches('[data-testid="debrief-saved"]')) && await page.evaluate(() => DSA.store.data.attempts.some(a => a.problem === "P0001" && a.outcome === "hinted")));
  await go(page, "#/problems");
  await tabTo(page, '[data-testid="bank-search"]');
  await page.keyboard.type("two sum");
  await page.waitForTimeout(300);
  check("B1 the bank search works from the keyboard", /Two Sum/.test(await text(page, '[data-testid="bank-list"]')));
  await tabTo(page, '[data-facet="diff"][data-value="Easy"]');
  await page.keyboard.press(" ");
  check("B2 Space toggles a filter chip", (await page.getAttribute('[data-facet="diff"][data-value="Easy"]', "aria-pressed")) === "true");
  await tabTo(page, ".pb-title");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => /^#\/problem\//.test(location.hash));
  check("B3 Enter on a result opens it", true);
  await ctx.close();
});

// ===================================================================== render times
await flow("render times", async () => {
  const { ctx, page } = await open(browser, { data: learner(), label: "speed" });
  await go(page, "#/problems");
  const ids = await page.evaluate(() => Object.keys(DSA.C.problems));
  const times = [];
  for (const id of ids) {
    times.push(await page.evaluate(async pid => {
      const t0 = performance.now();
      location.hash = "#/problem/" + pid;
      await new Promise(res => { const f = () => (document.querySelector("main").getAttribute("data-rendered") === "#/problem/" + pid ? res() : requestAnimationFrame(f)); f(); });
      return { id: pid, route: performance.now() - t0, render: +document.querySelector("main").dataset.renderMs };
    }, id));
  }
  times.sort((a, b) => b.render - a.render);
  const med = times[Math.floor(times.length / 2)].render;
  check(`P1 every problem page renders in under 100 ms (${times.length} pages)`, times[0].render < 100, `slowest ${times[0].id} ${times[0].render} ms, median ${med} ms`);
  note(`problem pages: slowest ${times[0].id} ${times[0].render} ms, median ${med} ms (render), slowest route change ${Math.round(Math.max(...times.map(t => t.route)))} ms including the frame`);
  await nav(page, "#/problems");
  const bank = +(await page.evaluate(() => document.querySelector("main").dataset.renderMs));
  check("P2 the bank renders in under 100 ms", bank < 100, `${bank} ms`);
  const filt = await page.evaluate(() => { const t0 = performance.now(); document.querySelector('[data-facet="diff"][data-value="Medium"]').click(); return performance.now() - t0; });
  check("P3 a filter change takes under 100 ms", filt < 100, `${filt.toFixed(1)} ms`);
  await ctx.close();
});

finalChecks();
await finish(browser);
