/* devui.js · #/dev/ui: a gallery of every component in the design system, in the current
 * theme or in both themes side by side (each half sets data-theme on a wrapper). Not linked
 * from navigation. It also measures the contrast of the main token pairs live. Use it to
 * check new screens and to take screenshots. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;

  const JAVA = `import java.util.*;

/** Counts subarrays whose sum is exactly k. */
class Solution {
    public int subarraySum(int[] nums, int k) {
        Map<Integer, Integer> seen = new HashMap<>();
        seen.put(0, 1);                     // the empty prefix
        int sum = 0, count = 0;
        // invariant: seen holds the prefix sums of nums[0..i)
        for (int x : nums) {
            sum += x;
            count += seen.getOrDefault(sum - k, 0);
            seen.merge(sum, 1, Integer::sum);
        }
        return count;
    }
}`;
  const JSON_SAMPLE = `{
  "problem": "P0560",
  "tests": [{ "a": [[1, 1, 1], 2], "e": 2 }],
  "ready": true,
  "limitMs": 3000
}`;
  const BASH = `# run the single-file harness (JDK 21)
java --source 21 P0560.java
LIMIT=5 bash run-tests.sh | tee result.txt`;
  const PS = `# Windows PowerShell
$env:JAVA_HOME = "C:\\Program Files\\Java\\jdk-21"
powershell -ExecutionPolicy Bypass -File run-tests.ps1 -Limit 5
Get-Content result.txt | Select-String "RESULT"`;

  const PAIRS = [
    ["--text", "--bg", 4.5], ["--muted", "--bg", 4.5], ["--muted", "--surface-2", 4.5], ["--accent", "--bg", 4.5], ["--accent-strong", "--accent-soft", 4.5],
    ["--on-accent", "--accent", 4.5], ["--on-bad", "--bad", 4.5], ["--ok-ink", "--ok-soft", 4.5], ["--warn-ink", "--warn-soft", 4.5], ["--bad-ink", "--bad-soft", 4.5],
    ["--info-ink", "--info-soft", 4.5], ["--tok-num", "--code-bg", 4.5], ["--tok-ann", "--code-bg", 4.5], ["--border-strong", "--bg", 3], ["--focus", "--bg", 3]
  ];
  function lum(hex) {
    const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(hex.trim());
    if (!m) return null;
    const c = [m[1], m[2], m[3]].map(x => parseInt(x, 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  const ratio = (a, b) => { const x = lum(a), y = lum(b); if (x == null || y == null) return null; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  function section(id, title, body, sfx) {
    return html`<section class="gallery-section" aria-labelledby="g-${id}${sfx}"><h2 id="g-${id}${sfx}" class="gallery-h">${title}</h2>${body}</section>`;
  }

  function gallery(sfx, withTimer) {
    const S = (id, title, body) => section(id, title, body, sfx);
    const tokens = ["--bg", "--bg-soft", "--surface", "--surface-2", "--border", "--border-strong", "--text", "--muted", "--accent", "--accent-strong", "--accent-soft", "--ok", "--ok-soft", "--warn", "--warn-soft", "--bad", "--bad-soft", "--info", "--info-soft", "--code-bg", "--term-bg"];
    const rows = Array.from({ length: 18 }, (_, i) => ({ id: "P0" + String(100 + i * 37).padStart(3, "0"), title: ["Two Sum", "Subarray Sum Equals K", "Koko Eating Bananas", "Top K Frequent Elements", "Merge Intervals", "Course Schedule"][i % 6], d: ["Easy", "Medium", "Hard"][i % 3], m: 10 + ((i * 7) % 35), st: ["solved", "attempted", "mastered"][i % 3] }));
    return html`
      ${S("tokens", "Colour tokens", html`<div class="swatches">${tokens.map(t => html`<div class="swatch"><span class="swatch-chip" style="background:var(${t})"></span><code>${t}</code><span class="swatch-val muted small" data-token="${t}"></span></div>`)}</div>
        <h3 class="h-sm mt-4">Measured contrast</h3><div class="contrast-table" data-contrast></div>`)}

      ${S("type", "Typography", html`<div class="prose">
          <p class="t-h1">Heading 1 · Prefix sums</p><p class="t-h2">Heading 2 · The invariant</p><p class="t-h3">Heading 3 · Complexity</p><p class="t-h4">Heading 4 · Edge cases</p>
          <p class="lead">A lead paragraph introduces the page in one or two sentences.</p>
          <p>Body text at about 70 characters a line. Inline <code>map.merge(sum, 1, Integer::sum)</code>, a <a href="#/dev/ui">link</a>, <b>bold</b>, <i>italic</i>, <mark>marked</mark>, x<sup>2</sup> and a<sub>i</sub>. Press ${ui.kbd("Ctrl", "K")} to search.</p>
          <p class="muted">Muted text for secondary information. <span class="small">Small text.</span> <span class="num">Tabular 1 234 567</span></p>
          <ul><li>Unordered item</li><li>Another item with <code>i &lt; n</code></li></ul><ol><li>Ordered step</li><li>Second step</li></ol>
        </div>`)}

      ${S("buttons", "Buttons", html`<div class="stack">
          <div class="btn-row"><button type="button" class="btn btn-primary">${ui.icon("play")}Primary</button><button type="button" class="btn btn-secondary">Secondary</button><button type="button" class="btn btn-ghost">Ghost</button><button type="button" class="btn btn-danger">${ui.icon("trash")}Danger</button></div>
          <div class="btn-row"><button type="button" class="btn btn-primary btn-sm">Small</button><button type="button" class="btn btn-primary">Medium</button><button type="button" class="btn btn-primary btn-lg">Large${ui.icon("arrow-right")}</button></div>
          <div class="btn-row"><button type="button" class="btn btn-secondary btn-icon" aria-label="Settings">${ui.icon("settings")}</button><button type="button" class="icon-btn" aria-label="Search">${ui.icon("search")}</button><button type="button" class="icon-btn" aria-pressed="true" aria-label="Revision mode">${ui.icon("bolt")}</button><button type="button" class="btn btn-primary" disabled>Disabled</button><button type="button" class="btn btn-secondary" disabled>Disabled</button><button type="button" class="link-btn">Link button</button></div>
        </div>`)}

      ${S("badges", "Badges and chips", html`<div class="stack">
          <div class="cluster">${ui.badge("Neutral")}${ui.badge("Accent", "accent")}${ui.badge("Solved", "ok", { icon: "check" })}${ui.badge("Due today", "warn", { icon: "clock" })}${ui.badge("Failed", "bad", { icon: "x" })}${ui.badge("Tier 1", "info")}${ui.badge("New", "solid")}</div>
          <div class="chips">${ui.chip("Hashing", { pressed: true, value: "h" })}${ui.chip("Two pointers", { pressed: false, value: "tp" })}${ui.chip("Link chip", { href: "#/dev/ui", icon: "link" })}${ui.chip("Removable", { removable: "x" })}</div>
        </div>`)}

      ${S("cards", "Cards and stat tiles", html`<div class="grid">
          ${ui.card({ eyebrow: "Lesson 5.4", title: "Prefix sums and difference arrays", body: html`<p class="muted">Store running totals once, so any range total is a subtraction.</p>`, foot: html`${ui.badge("Core", "accent")}${ui.badge("60 min")}`, href: "#/dev/ui" })}
          ${ui.card({ title: "A plain card", icon: "practice", body: "Cards hold one idea each. The title link can cover the whole card." })}
          ${ui.card({ title: "Soft card", tone: "soft", body: "For secondary panels and side notes." })}
          ${ui.card({ title: "Accent card", tone: "accent", body: "For the one thing to do next." })}
        </div>
        <div class="stats mt-3">${ui.stat({ label: "Streak", icon: "flame", value: "12", unit: "days", sub: "Never miss twice" })}${ui.stat({ label: "Minutes this week", icon: "clock", value: "315", trend: "up", sub: "+45 on last week" })}${ui.stat({ label: "Retention at +14 days", icon: "trend", value: "78%", trend: "down", sub: "−4 points" })}${ui.stat({ label: "Patterns mastered", icon: "star", value: "9", unit: "/ 70" })}</div>`)}

      ${S("progress", "Progress bars and rings", html`<div class="stack">
          ${ui.progressBar(42, { label: "Course progress", meta: "Course progress", valueText: "74 of 175" })}
          ${ui.progressBar(100, { label: "Module 5", tone: "ok", showValue: true, size: "lg" })}
          ${ui.progressBar(65, { label: "Due reviews", tone: "warn", showValue: true, size: "sm" })}
          <div class="cluster-lg">${ui.ring(0, { label: "Lessons" })}${ui.ring(35, { label: "Lessons" })}${ui.ring(72, { label: "Module", size: 64, stroke: 4 })}${ui.ring(100, { label: "Phase 0", tone: "ok", size: 64 })}${ui.ring(18, { label: "Small", size: 32, stroke: 6 })}</div>
        </div>`)}

      ${S("callouts", "Callouts", html`${["tip", "watch", "interview", "production", "info", "ok", "warn", "bad"].map(k => ui.callout(k, html`<p>${{ tip: "Say the invariant aloud before you write the loop.", watch: "-1 % 5 is -1 in Java; use Math.floorMod for remainders.", interview: "Interviewers want the brute force first, then its bottleneck.", production: "Databases expose prefix sums as window functions.", info: "A neutral note.", ok: "Saved and verified.", warn: "Due retries are waiting.", bad: "The RESULT line does not match this suite." }[k]}</p>`))}`)}

      ${S("banners", "Banners", html`<div class="stack-sm"><div class="banner">${ui.icon("storage")}<div class="banner-text"><b>Progress is not being saved.</b> Export a backup before you close this tab.</div><div class="banner-actions"><button type="button" class="btn btn-sm btn-primary">Export backup</button></div></div>
          <div class="banner banner-info">${ui.icon("refresh")}<div class="banner-text"><b>Progress changed in another tab.</b> Reload to continue.</div><div class="banner-actions"><button type="button" class="btn btn-sm btn-primary">Reload</button></div></div>
          <div class="banner banner-bad">${ui.icon("alert")}<div class="banner-text"><b>Storage is full.</b> Your latest changes are not saved.</div></div></div>`)}

      ${S("tabs", "Tabs, accordions, disclosure", html`${ui.tabs({ id: "g-tabs" + sfx, label: "Solution views", tabs: [{ id: "idea", label: "Idea", html: "<p>Prefix sums turn a range sum into one subtraction.</p>" }, { id: "code", label: "Code", html: "<p>The Java solution goes here.</p>" }, { id: "cost", label: "Cost", badge: "O(n)", html: "<p>One pass with a hash map: O(n) expected time.</p>" }] })}
        ${ui.tabs({ id: "g-pills" + sfx, label: "Pill tabs", pills: true, tabs: [{ id: "week", label: "Week", html: "<p>Pill style for compact switches.</p>" }, { id: "month", label: "Month", html: "<p>Month view.</p>" }] })}
        ${ui.accordion([{ title: "Clarifying questions", sub: "4", html: "<p>Can the array contain negative numbers? Yes.</p>", open: true }, { title: "Correctness argument", html: "<p>Initialisation, maintenance, termination.</p>" }, { title: "Complexity", html: "<p>O(n) time, O(n) space.</p>" }], { single: true })}
        <details class="disclosure mt-3"><summary>${ui.icon("chevron")}Show the hint</summary><p class="mt-2">Rewrite the sum of a subarray as a difference of two prefix sums.</p></details>`)}

      ${S("forms", "Form fields", html`<div class="form">
          <div class="field-row">${ui.field({ id: "g-f1" + sfx, label: "Name", value: "Purvam", hint: "Shown on Today." })}${ui.field({ id: "g-f2" + sfx, label: "Start date", type: "date", value: U.todayISO() })}</div>
          <div class="field-row">${ui.field({ id: "g-f3" + sfx, label: "Minutes", type: "number", value: "35", error: "Enter a number from 1 to 240." })}${ui.field({ id: "g-f4" + sfx, label: "Pattern", type: "select", value: "hashing", options: [{ value: "hashing", label: "Hashing and counting" }, { value: "prefix", label: "Prefix sums" }] })}</div>
          ${ui.field({ id: "g-f5" + sfx, label: "End-of-day note", type: "textarea", optional: true, rows: 2, placeholder: "Two lines: what went well, what to fix" })}
          <div class="field-row">${ui.segmented({ name: "g-seg" + sfx, legend: "Theme", value: "light", options: [{ value: "light", label: "Light", icon: "sun" }, { value: "dark", label: "Dark", icon: "moon" }, { value: "system", label: "System" }] })}${ui.segmented({ name: "g-seg2" + sfx, legend: "Size", size: "sm", value: "m", options: [{ value: "s", label: "S" }, { value: "m", label: "M" }, { value: "l", label: "L" }] })}</div>
          ${ui.toggle({ id: "g-sw" + sfx, label: "Revision mode", hint: "Show only the essentials.", checked: true })}
          <div class="checks">${ui.check({ id: "g-c1" + sfx, label: "I will practise this way", checked: true })}${ui.check({ id: "g-c2" + sfx, label: "Test me out of M3", hint: "A 20-minute check." })}</div>
          <fieldset><legend class="label">Option cards</legend><div class="option-cards mt-2">${["Light", "Standard", "Intensive"].map((p, i) => html`<label class="option-card"><input type="radio" name="g-oc${sfx}" value="${p}"${i === 1 ? raw(" checked") : ""}><span class="option-card-body"><span class="option-card-title">${p}</span><span class="option-card-meta">${[6, 8, 12][i]} sessions a week</span></span></label>`)}</div></fieldset>
        </div>`)}

      ${S("table", "Table with a sticky header", ui.table({ caption: "Sample problem log", maxHeight: "260px", columns: [{ key: "id", label: "Problem", rowHeader: true }, { key: "title", label: "Title" }, { key: "d", label: "Difficulty" }, { key: "m", label: "Minutes", num: true }, { key: "st", label: "Status", render: r => ui.badge(r.st, r.st === "mastered" ? "ok" : r.st === "solved" ? "info" : "warn") }], rows, rowClass: r => (r.m === 31 ? "is-current" : "") }))}

      ${S("code", "Code and terminal blocks", html`${ui.codeBlock(JAVA, "java", { title: "Solution.java", highlight: [11, "12-13"] })}
        <div class="grid-2">${ui.codeBlock(JSON_SAMPLE, "json", { title: "tests.json" })}${ui.codeBlock("RESULT P0560 s1a2b3c4 12/12 111111111111 0x9f3k2", "text", { lines: false })}</div>
        ${ui.codeBlock(BASH, "bash")}${ui.codeBlock(PS, "powershell", { title: "run.ps1" })}
        ${ui.terminal([{ cmd: "java --source 21 P0560.java" }, { out: "test 1  [1,1,1], k=2   expected 2   got 2   ok" }, { ok: "RESULT P0560 s1a2b3c4 12/12 111111111111 0x9f3k2" }, { cmd: "bash run-tests.sh" }, { bad: "test 3  TIME LIMIT (3 s)" }], { title: "bash · WSL" })}
        ${ui.terminal("PS> powershell -ExecutionPolicy Bypass -File run-tests.ps1\nAll 9 tests passed in 1.4 s", { shell: "powershell" })}`)}

      ${S("empty", "Empty state", ui.empty({ icon: "notes", title: "No notes yet", msg: "Notes you write on lessons and problems appear here.", actions: html`<a class="btn btn-secondary" href="#/dev/ui">Go to Today</a>` }))}

      ${S("heat", "Heatmap scale", html`<div class="cluster-lg"><div class="heat-grid" role="group" aria-label="Twelve weeks of activity">${Array.from({ length: 84 }, (_, i) => ui.heat(U.rng(i + 7).int(5), `Day ${i + 1}: sample value`, { today: i === 80 }))}</div>${ui.heatLegend()}</div>`)}

      ${S("diagrams", "Diagram classes and region shading", html`<figure class="diagram"><svg viewBox="0 0 520 170" role="img" aria-label="Five cells; cells 1 to 3 are the window, cell 4 is hatched as excluded, an arrow points from the label to cell 2.">
          ${[0, 1, 2, 3, 4].map(i => raw(`<rect class="${i === 0 ? "c-mute" : i < 4 ? (i === 2 ? "c-alt" : "c-hl") : "c-hatch"}" x="${30 + i * 92}" y="40" width="80" height="44" rx="8"/><text class="t" x="${70 + i * 92}" y="67" text-anchor="middle">${[3, 1, 4, 1, 5][i]}</text><text class="t-s" x="${70 + i * 92}" y="104" text-anchor="middle">${i}</text>`))}
          <path class="ln" d="M30 130 H470"/><rect class="c-dots" x="122" y="118" width="264" height="24" rx="6"/><text class="t t-b" x="254" y="135" text-anchor="middle">window [1, 3]</text>
          <path class="ar" d="M 254 18 L 254 36"/><text class="t-s" x="262" y="16">mid</text><rect class="c-box" x="420" y="118" width="80" height="24" rx="6"/><text class="t-s" x="460" y="135" text-anchor="middle">c-box</text>
        </svg><figcaption>.c-box, .c-hl, .c-alt, .c-mute, .c-hatch, .c-dots, .t, .t-s, .t-b, .ar and .ln. Region shading always pairs a pattern or label with colour.</figcaption></figure>
        <div class="cluster-lg"><span class="shade-legend"><span class="shade-swatch shade-hatch"></span>Excluded (hatched)</span><span class="shade-legend"><span class="shade-swatch shade-dots"></span>Candidate (dotted)</span><span class="shade-legend"><span class="shade-swatch shade-cross"></span>Invalid (cross-hatched)</span><span class="shade-legend"><span class="shade-swatch shade-solid"></span>In window (solid)</span></div>`)}

      ${S("overlays", "Dialogs and toasts", html`<div class="btn-row"><button type="button" class="btn btn-secondary" data-g="dialog">Open a dialog</button><button type="button" class="btn btn-secondary" data-g="confirm">Confirm (danger)</button><button type="button" class="btn btn-secondary" data-g="sheet">Bottom sheet</button>${["info", "ok", "warn", "bad"].map(t => html`<button type="button" class="btn btn-ghost" data-g="toast" data-tone="${t}">Toast: ${t}</button>`)}</div>`)}

      ${withTimer ? S("timer", "Focus timer component", html`<div class="timer-slot" data-timer-slot></div><p class="muted small">DSA.ui.focusTimer({ minutes, onTick, onDone }): 25 or 50 minutes, then a 5-minute break; focused minutes are reported to the caller.</p>`) : ""}

      ${S("icons", "Icons", html`<ul class="icon-grid list-plain" role="list">${ui.icons.map(n => html`<li>${ui.icon(n)}<code>${n}</code></li>`)}</ul>`)}

      ${S("pagehead", "Page head", html`<div class="card card-flat">${raw(String(ui.pageHead({ crumbs: [{ label: "Learn", href: "#/dev/ui" }, { label: "Module 5", href: "#/dev/ui" }, { label: "Lesson 5.4" }], eyebrow: "Lesson 5.4 · Core", title: "Prefix sums and difference arrays", lead: "Store running totals once, so that any range total is a subtraction.", actions: html`<button type="button" class="btn btn-primary">${ui.icon("play")}Start</button><button type="button" class="btn btn-secondary">Mark complete</button>` })).replace("<h1", '<p role="heading" aria-level="2"').replace("</h1>", "</p>"))}</div>`)}

      ${S("prose", "Content HTML (enhanced)", html`<div class="prose" data-prose-sample><p>Authored content is plain HTML. After rendering, <code>DSA.ui.enhance(root)</code> highlights code, adds copy buttons, wraps tables and marks <a href="https://docs.oracle.com/en/java/javase/21/">external links</a>.</p>
          <pre><code>int lo = 0, hi = nums.length;      // [lo, hi)
while (lo &lt; hi) {
    int mid = lo + (hi - lo) / 2;
    if (nums[mid] &lt; target) lo = mid + 1; else hi = mid;
}</code></pre>
          <table><thead><tr><th>n</th><th>Allowed</th></tr></thead><tbody><tr><td>≤ 20</td><td>2ⁿ</td></tr><tr><td>≤ 5,000</td><td>n²</td></tr><tr><td>≤ 10⁶</td><td>n log n</td></tr></tbody></table>
          <p class="rev-hide">This paragraph has <code>.rev-hide</code>: revision mode hides it.</p><p class="rev-only">${ui.badge("Revision", "accent", { icon: "bolt" })} This paragraph has <code>.rev-only</code>: only revision mode shows it.</p></div>`)}`;
  }

  function measure(root) {
    for (const scope of root.querySelectorAll("[data-scope]")) {
      const cs = getComputedStyle(scope);
      for (const el of scope.querySelectorAll("[data-token]")) el.textContent = cs.getPropertyValue(el.dataset.token).trim();
      const box = scope.querySelector("[data-contrast]");
      if (!box) continue;
      const rows = PAIRS.map(([fg, bg, min]) => {
        const r = ratio(cs.getPropertyValue(fg), cs.getPropertyValue(bg));
        const ok = r != null && r >= min;
        return [`${fg} on ${bg}`, r == null ? "n/a" : r.toFixed(2) + ":1", ui.badge(ok ? `Passes ${min}:1` : `Below ${min}:1`, ok ? "ok" : "bad", { icon: ok ? "check" : "x" })];
      });
      box.innerHTML = String(ui.table({ caption: "Contrast of token pairs", compact: true, maxHeight: "none", columns: [{ key: 0, label: "Pair", render: r => html`<code>${r[0]}</code>` }, { key: 1, label: "Ratio", num: true }, { key: 2, label: "WCAG AA" }], rows }));
    }
  }

  function screen(root, args, ctx) {
    const mode = ctx.params.view === "both" ? "both" : ctx.params.view === "light" || ctx.params.view === "dark" ? ctx.params.view : "current";
    const scopes = mode === "both" ? [["light", "-l"], ["dark", "-d"]] : mode === "current" ? [[null, ""]] : [[mode, "-" + mode[0]]];
    root.innerHTML = String(html`${ui.pageHead({ eyebrow: "Development", title: "Component gallery", lead: "Every component of the design system. Not linked from navigation: use it to check screens, contrast and screenshots. The API is in docs/APP-API.md." })}
      <nav class="cluster gallery-views" aria-label="Gallery view">${[["current", "Current theme"], ["light", "Light"], ["dark", "Dark"], ["both", "Side by side"]].map(([v, l]) => html`<a class="chip" href="#/dev/ui?view=${v}"${v === mode ? raw(' aria-current="page"') : ""}>${l}</a>`)}</nav>
      <div class="gallery${mode === "both" ? " gallery-both" : ""}">${scopes.map(([theme, sfx], i) => html`<div class="gallery-scope" data-scope${theme ? raw(` data-theme="${theme}"`) : ""}>${mode === "both" ? html`<p class="gallery-scope-title">${theme === "dark" ? "Dark" : "Light"} theme</p>` : ""}${gallery(sfx, i === 0)}</div>`)}</div>`);
    const slot = root.querySelector("[data-timer-slot]");
    let timer = null;
    if (slot) {
      timer = ui.focusTimer({ onDone: info => ui.toast(`Focus timer reported ${U.plural(info.minutes, "minute")}${info.completed ? "" : " (stopped early)"}.`, "info") });
      slot.appendChild(timer.el);
    }
    U.on(root, "click", "[data-g]", async (e, b) => {
      const k = b.dataset.g;
      if (k === "dialog") ui.dialog({ title: "Log this attempt", body: html`${ui.field({ id: "g-dlg-min", label: "Minutes", type: "number", value: "32" })}<p class="muted small mt-2">Dialogs keep focus inside, close with Esc and return focus to the button that opened them.</p>`, actions: [{ label: "Cancel", tone: "secondary" }, { label: "Save", tone: "primary", onClick: () => { ui.toast("Saved (gallery only).", "ok"); } }] });
      if (k === "confirm") { const yes = await ui.confirm({ title: "Delete this note?", message: "This cannot be undone.", okLabel: "Delete", danger: true }); ui.toast(yes ? "Confirmed." : "Cancelled.", "info"); }
      if (k === "sheet") ui.dialog({ title: "Bottom sheet", sheet: true, body: "<p>Phones use sheets for menus such as More.</p>", actions: [{ label: "Close", tone: "primary" }] });
      if (k === "toast") ui.toast({ info: "Retries are due today.", ok: "Backup saved.", warn: "Storage is nearly full.", bad: "The RESULT line does not match." }[b.dataset.tone], b.dataset.tone, b.dataset.tone === "info" ? { action: { label: "Open", onClick: () => {} } } : {});
    }, { signal: ctx.signal });
    requestAnimationFrame(() => measure(root));
    const off = DSA.store.on("change", () => requestAnimationFrame(() => root.isConnected && measure(root)));
    return () => { off(); if (timer) timer.destroy(); };
  }

  DSA.router.register("dev/ui", screen, { title: "Component gallery", nav: null });
})();
