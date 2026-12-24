/* parsons.js · widget 15, the Parsons player (brief A8.15, AUTHORING §4.5).
 *   DSA.widgets.parsons.mount(container, { task, id, seed, onEvent, headingLevel, title }) → handle
 * task.type "parsons": a two-dimensional Parsons problem in Java. The learner builds "Your
 * program" from "Lines to choose from" (the correct lines shuffled with distractor lines taken
 * from the defect taxonomy), in order and with the right indentation. Checking names the first
 * wrong line and, for a chosen distractor, its why. After every two failed tries one distractor
 * is removed. Keyboard: both lists are listboxes (↑ ↓ Home End move the selection; Enter or Space
 * adds a line; Alt+↑ ↓ moves a line of the program; → ← indent and outdent; Delete removes),
 * and every action also has a button.
 * task.type "blanks": fill-the-blank code; each [[n]] is a select (when the blank has options)
 * or a text box, checked tolerantly; after two failed tries one wrong option is removed.
 * Events (onEvent): { type: "check", ok, tries, first }, { type: "solved", tries },
 * { type: "removed", code }, { type: "reveal" }. The pure checkers P.evaluate and
 * P.evaluateBlanks are used by the tests. Plain script: nothing at load time touches the DOM. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const DSA = (G.DSA = G.DSA || {});
  const W = (DSA.widgets = DSA.widgets || {});
  const P = (W.parsons = W.parsons || {});
  const MAX_INDENT = 6;

  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ESC[c]);
  const normLine = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  const icon = n => (DSA.ui && DSA.ui.icon ? String(DSA.ui.icon(n)) : "");
  const hl = code => (DSA.ui && DSA.ui.highlight ? String(DSA.ui.highlight(code, "java")) : esc(code));
  /** A key cap: an arrow icon with its name for screen readers (some fonts lack the arrow characters). */
  const key = (iconName, word) => (DSA.ui && DSA.ui.icon ? `<kbd>${icon(iconName)}<span class="sr-only">${word}</span></kbd>` : `<kbd>${word}</kbd>`);
  let uidN = 0;
  const uid = () => "pz" + (++uidN).toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  function seededOrder(seed, n) {
    const ids = Array.from({ length: n }, (_, i) => i);
    const U = DSA.util;
    if (U && U.rng) return U.rng(seed).shuffle(ids);
    return ids.reverse();
  }

  // ------------------------------------------------------------ pure checking
  /** All the lines of a Parsons task with ids: solution lines "l<i>", distractors "d<i>". */
  P.items = function (task) {
    const lines = (task.lines || []).map((x, i) => ({ id: "l" + i, code: String(x.code), indent: x.indent | 0, distractor: false }));
    const dis = (task.distractors || []).map((x, i) => ({ id: "d" + i, code: String(x.code), indent: x.indent | 0, distractor: true, defect: x.defect || null, why: x.why || "" }));
    return lines.concat(dis);
  };
  /**
   * evaluate(task, program) → { ok: true } or { ok: false, index, kind, code, why, defect }:
   * the first wrong line of the program ([{ id, indent }]). kind: "distractor" (a line that does
   * not belong), "order" (a line out of place), "indent" (right line, wrong depth), "missing"
   * (the program stops early) or "extra". Equal lines (two "}") are interchangeable.
   */
  P.evaluate = function (task, program) {
    const sol = task.lines || [];
    const byId = new Map(P.items(task).map(x => [x.id, x]));
    const prog = program || [];
    const n = Math.max(prog.length, sol.length);
    for (let i = 0; i < n; i++) {
      const it = prog[i];
      if (!it) return { ok: false, index: i, kind: "missing" };
      const info = byId.get(it.id) || { code: "", distractor: true };
      if (info.distractor) return { ok: false, index: i, kind: "distractor", code: info.code, why: info.why || "", defect: info.defect || null };
      if (i >= sol.length) return { ok: false, index: i, kind: "extra", code: info.code };
      if (normLine(info.code) !== normLine(sol[i].code)) return { ok: false, index: i, kind: "order", code: info.code };
      if ((it.indent | 0) !== (sol[i].indent | 0)) return { ok: false, index: i, kind: "indent", code: info.code };
    }
    return { ok: true };
  };
  /** The solution as code, four spaces per indentation level. */
  P.solutionCode = task => (task.lines || []).map(x => "    ".repeat(x.indent | 0) + x.code).join("\n");
  /** splits "while (lo [[1]] hi)" into [{ text: "while (lo " }, { blank: 1 }, { text: " hi)" }] per line. */
  P.parseBlanks = function (code) {
    return String(code || "").split("\n").map(line => {
      const parts = [];
      const re = /\[\[(\d+)\]\]/g;
      let last = 0, m;
      while ((m = re.exec(line))) { if (m.index > last) parts.push({ text: line.slice(last, m.index) }); parts.push({ blank: +m[1] }); last = m.index + m[0].length; }
      if (last < line.length || !parts.length) parts.push({ text: line.slice(last) });
      return parts;
    });
  };
  const blankAccepts = b => [b.answer].concat(b.accept || []).filter(x => x != null);
  function blankOk(b, value) {
    const v = String(value == null ? "" : value);
    if (!v.trim()) return null;
    if ((b.options || []).length) return v === String(b.answer);
    const Q = DSA.quiz;
    if (Q && Q.matchCode) return Q.matchCode(v, blankAccepts(b)) === true;
    return blankAccepts(b).some(a => String(a).replace(/\s+/g, "") === v.replace(/\s+/g, ""));
  }
  /** evaluateBlanks(task, values) → { ok, per: [true | false | null], first: index of the first wrong or empty blank, or -1 }. */
  P.evaluateBlanks = function (task, values) {
    const per = (task.blanks || []).map((b, i) => blankOk(b, values[i]));
    const first = per.findIndex(v => v !== true);
    return { ok: first < 0 && per.length > 0, per, first };
  };
  P.blanksSolution = task => String(task.code || "").replace(/\[\[(\d+)\]\]/g, (m, n) => { const b = (task.blanks || [])[+n - 1]; return b ? String(b.answer) : m; });

  // ------------------------------------------------------------ the Parsons player
  P.mount = function (container, o) {
    if (!container) throw new Error("DSA.widgets.parsons.mount(container, options): container is required");
    const task = o.task || {};
    const nothing = msg => { container.innerHTML = `<p class="pz-none">${esc(msg)}</p>`; return { el: container.firstChild, destroy() { container.innerHTML = ""; }, state: () => ({}), check() { return null; } }; };
    if (task.type === "blanks") return (task.blanks || []).length && /\[\[\d+\]\]/.test(task.code || "") ? mountBlanks(container, o) : nothing("This fill-the-blank task has no blanks yet.");
    if (!(task.lines || []).length) return nothing("This Parsons problem has no lines yet.");
    const id = o.id || uid();
    const hLevel = Math.min(6, Math.max(2, o.headingLevel || 3));
    const items = P.items(task);
    const byId = new Map(items.map(x => [x.id, x]));
    const order = seededOrder(o.seed || task.title || "parsons", items.length);
    const rank = new Map(order.map((k, pos) => [items[k].id, pos]));     // a stable pool order
    const st = { pool: items.map(x => x.id).sort((a, b) => rank.get(a) - rank.get(b)), prog: [], sp: 0, sg: 0, tries: 0, fails: 0, solved: false, removed: [], first: null, revealed: false };
    const emit = (type, data) => { if (typeof o.onEvent === "function") { try { o.onEvent(Object.assign({ type }, data)); } catch (e) { console.error("DSA.widgets.parsons: onEvent failed", e); } } };
    const ac = typeof AbortController === "function" ? new AbortController() : null;
    const on = (node, type, f) => node.addEventListener(type, f, ac ? { signal: ac.signal } : false);

    const root = document.createElement("section");
    root.className = "pz";
    root.setAttribute("aria-labelledby", id + "-title");
    root.setAttribute("data-testid", "parsons");
    root.innerHTML = `
<div class="pz-head"><p class="pz-eyebrow">Parsons problem · order and indentation</p><h${hLevel} class="pz-title" id="${id}-title">${esc(o.title || task.title || "Put the lines in order")}</h${hLevel}></div>
<p class="pz-help">Build <b>Your program</b> from the <b>Lines to choose from</b>: add the lines you need in order, then indent each one to the right depth. Some lines do not belong: leave them out.</p>
<details class="disclosure pz-keys no-print"><summary>${icon("chevron")}Keys</summary>
  <ul class="pz-keylist"><li>${key("arrow-up", "Up arrow")} ${key("arrow-down", "Down arrow")} <kbd>Home</kbd> <kbd>End</kbd> select a line in either list</li><li><kbd>Enter</kbd> or <kbd>Space</kbd> on a line to choose from adds it to the end of your program</li><li><kbd>Alt</kbd> + ${key("arrow-up", "Up arrow")} or ${key("arrow-down", "Down arrow")} moves the selected line of your program</li><li>${key("arrow-right", "Right arrow")} indents it, ${key("arrow-left", "Left arrow")} outdents it, <kbd>Delete</kbd> puts it back</li><li><kbd>Tab</kbd> moves between the lists and the buttons</li></ul></details>
<div class="pz-cols">
  <div class="pz-col">
    <p class="pz-label" id="${id}-pool-l">Lines to choose from <span class="pz-count" data-pz-count="pool"></span></p>
    <ul class="pz-list pz-pool" role="listbox" aria-labelledby="${id}-pool-l" aria-describedby="${id}-pool-h" data-testid="parsons-pool"></ul>
    <p class="pz-empty" data-pz-empty="pool" hidden>Every line is in your program.</p>
    <p class="pz-hint" id="${id}-pool-h">Enter, a second tap or Add to program puts the selected line at the end of your program.</p>
    <div class="pz-tools" role="group" aria-label="Lines to choose from"><button type="button" class="btn btn-secondary btn-sm" data-pz="add" data-testid="parsons-add">${icon("plus")}<span>Add to program</span></button></div>
  </div>
  <div class="pz-col">
    <p class="pz-label" id="${id}-prog-l">Your program <span class="pz-count" data-pz-count="prog"></span></p>
    <ol class="pz-list pz-prog" role="listbox" aria-labelledby="${id}-prog-l" aria-describedby="${id}-prog-h" data-testid="parsons-program"></ol>
    <p class="pz-empty" data-pz-empty="prog">Empty. Add lines from the list of lines to choose from.</p>
    <p class="pz-hint" id="${id}-prog-h">Alt with the Up or Down arrow moves the selected line; the Right and Left arrows indent and outdent it; Delete puts it back.</p>
    <div class="pz-tools" role="group" aria-label="Your program">
      <button type="button" class="btn btn-secondary btn-sm" data-pz="up" data-testid="parsons-up">${icon("arrow-up")}<span>Move up</span></button>
      <button type="button" class="btn btn-secondary btn-sm" data-pz="down" data-testid="parsons-down">${icon("arrow-down")}<span>Move down</span></button>
      <button type="button" class="btn btn-secondary btn-sm" data-pz="outdent" data-testid="parsons-outdent">${icon("arrow-left")}<span>Outdent</span></button>
      <button type="button" class="btn btn-secondary btn-sm" data-pz="indent" data-testid="parsons-indent">${icon("arrow-right")}<span>Indent</span></button>
      <button type="button" class="btn btn-ghost btn-sm" data-pz="remove" data-testid="parsons-remove">${icon("x")}<span>Remove</span></button>
    </div>
  </div>
</div>
<p class="btn-row pz-actions"><button type="button" class="btn btn-primary" data-pz="check" data-testid="parsons-check">${icon("check")}<span>Check my program</span></button><button type="button" class="btn btn-ghost" data-pz="reset" data-testid="parsons-reset">${icon("reset")}<span>Start over</span></button><button type="button" class="btn btn-secondary" data-pz="solution" data-testid="parsons-solution-btn" hidden>${icon("eye")}<span>Show the solution</span></button></p>
<div class="pz-feedback" role="status" aria-live="polite" data-testid="parsons-feedback"></div>
<div class="pz-solution" data-testid="parsons-solution" hidden></div>
<div class="pz-print print-only"><p><b>Solution</b></p><pre class="pz-print-code">${esc(P.solutionCode(task))}</pre></div>
<p class="sr-only" aria-live="polite" data-pz-say></p>`;
    if (container.replaceChildren) container.replaceChildren(root); else { container.innerHTML = ""; container.appendChild(root); }
    const q = s => root.querySelector(s);
    const E = { pool: q(".pz-pool"), prog: q(".pz-prog"), fb: q(".pz-feedback"), sol: q(".pz-solution"), solBtn: q('[data-pz="solution"]'), say: q("[data-pz-say]") };
    let sayT = 0;
    const say = t => { E.say.textContent = ""; clearTimeout(sayT); sayT = setTimeout(() => { E.say.textContent = t; }, 40); };
    const codeOf = idv => (byId.get(idv) || {}).code || "";

    function paint(focus) {
      st.sp = Math.max(0, Math.min(st.sp, st.pool.length - 1));
      st.sg = Math.max(0, Math.min(st.sg, st.prog.length - 1));
      E.pool.innerHTML = st.pool.map((iid, k) => `<li role="option" class="pz-line" id="${id}-p-${iid}" data-id="${iid}" tabindex="${k === st.sp ? 0 : -1}" aria-selected="${k === st.sp}"><code class="pz-code-t">${hl(codeOf(iid))}</code></li>`).join("");
      // the accessible name comes from the content: "Line 5, indent 1: sum += x;" (+ "first wrong line")
      E.prog.innerHTML = st.prog.map((it, k) => {
        const wrong = st.first === k;
        return `<li role="option" class="pz-line${wrong ? " is-first-wrong" : ""}" id="${id}-g-${k}" data-k="${k}" tabindex="${k === st.sg ? 0 : -1}" aria-selected="${k === st.sg}" style="--pz-ind:${it.indent}"><span class="pz-ln" aria-hidden="true">${k + 1}</span><span class="pz-guides" aria-hidden="true"></span><span class="sr-only">Line ${k + 1}, indent ${it.indent}: </span><code class="pz-code-t">${hl(codeOf(it.id))}</code>${wrong ? `<span class="pz-flag">${icon("alert")}<span>first wrong line</span></span>` : ""}</li>`;
      }).join("");
      q('[data-pz-count="pool"]').textContent = `(${st.pool.length})`;
      q('[data-pz-count="prog"]').textContent = `(${st.prog.length} ${st.prog.length === 1 ? "line" : "lines"})`;
      q('[data-pz-empty="pool"]').hidden = st.pool.length > 0;
      q('[data-pz-empty="prog"]').hidden = st.prog.length > 0;
      E.pool.hidden = !st.pool.length;
      E.prog.hidden = !st.prog.length;
      // with an empty list the listbox is hidden, so the tab stop moves to its buttons
      const has = { pool: st.pool.length > 0, prog: st.prog.length > 0 };
      q('[data-pz="add"]').disabled = !has.pool;
      for (const b of ["up", "down", "outdent", "indent", "remove"]) q(`[data-pz="${b}"]`).disabled = !has.prog;
      if (has.prog) {
        q('[data-pz="up"]').disabled = st.sg === 0;
        q('[data-pz="down"]').disabled = st.sg >= st.prog.length - 1;
        q('[data-pz="outdent"]').disabled = st.prog[st.sg].indent <= 0;
        q('[data-pz="indent"]').disabled = st.prog[st.sg].indent >= MAX_INDENT;
      }
      if (focus === "pool" && has.pool) E.pool.children[st.sp].focus();
      else if (focus === "prog" && has.prog) E.prog.children[st.sg].focus();
      else if (focus === "pool" || focus === "prog") { const b = q(focus === "pool" ? '[data-pz="check"]' : '[data-pz="add"]'); if (b && !b.disabled) b.focus(); }
    }
    const touched = () => { st.first = null; };

    function add(target) {
      if (!st.pool.length) return;
      const iid = st.pool.splice(st.sp, 1)[0];
      st.prog.push({ id: iid, indent: 0 });
      st.sg = st.prog.length - 1;
      touched();
      paint(target);
      say(`Added ${codeOf(iid)} as line ${st.prog.length} of your program, indent 0.`);
    }
    function move(delta, target) {
      const k = st.sg, j = k + delta;
      if (j < 0 || j >= st.prog.length) { say(delta < 0 ? "Already the first line." : "Already the last line."); return; }
      [st.prog[k], st.prog[j]] = [st.prog[j], st.prog[k]];
      st.sg = j;
      touched();
      paint(target);
      say(`${codeOf(st.prog[j].id)} is now line ${j + 1}.`);
    }
    function indent(delta, target) {
      const it = st.prog[st.sg];
      if (!it) return;
      const v = Math.max(0, Math.min(MAX_INDENT, it.indent + delta));
      if (v === it.indent) { say(delta > 0 ? "Already at the deepest indent." : "Already at indent 0."); return; }
      it.indent = v;
      touched();
      paint(target);
      say(`Line ${st.sg + 1}: indent ${v}.`);
    }
    function remove(target) {
      const it = st.prog[st.sg];
      if (!it) return;
      st.prog.splice(st.sg, 1);
      st.pool.push(it.id);
      st.pool.sort((a, b) => rank.get(a) - rank.get(b));
      st.sp = st.pool.indexOf(it.id);
      touched();
      paint(target === undefined ? (st.prog.length ? "prog" : "pool") : target);
      say(`${codeOf(it.id)} is back in the lines to choose from.`);
    }
    function removeDistractor() {
      const left = items.filter(x => x.distractor && !st.removed.includes(x.id));
      if (!left.length) return null;
      const inPool = left.filter(x => st.pool.includes(x.id)).sort((a, b) => rank.get(a.id) - rank.get(b.id));
      const pick = inPool[0] || left[0];
      st.removed.push(pick.id);
      st.pool = st.pool.filter(x => x !== pick.id);
      const k = st.prog.findIndex(x => x.id === pick.id);
      if (k >= 0) st.prog.splice(k, 1);
      emit("removed", { code: pick.code });
      return { item: pick, fromProgram: k >= 0 };
    }
    function check() {
      st.tries++;
      const r = P.evaluate(task, st.prog);
      let msg;
      if (r.ok) {
        st.solved = true; st.first = null;
        msg = `<p class="pz-verdict is-right">${icon("check-circle")}<span><b>Correct.</b> Every line is in order and indented${st.tries > 1 ? ` (${st.tries} tries)` : " (first try)"}.</span></p>`;
        E.fb.innerHTML = msg;
        paint(null);
        emit("check", { ok: true, tries: st.tries, first: null });
        emit("solved", { tries: st.tries });
        showSolution(false);
        return r;
      }
      st.fails++;
      st.first = r.kind === "missing" ? null : r.index;
      const line = `line ${r.index + 1}`;
      const code = r.code ? ` <code>${hl(r.code)}</code>` : "";
      const defect = r.defect && DSA.learn && DSA.learn.defectLabel ? ` <span class="pz-defect">${icon("bug")}${esc(DSA.learn.defectLabel(r.defect))}</span>` : "";
      if (r.kind === "distractor") msg = `<b>The first wrong line is ${line}:</b>${code} does not belong.${defect} ${esc(r.why)}`;
      else if (r.kind === "order") msg = `<b>The first wrong line is ${line}:</b>${code} is not in its place. Every line above it is right.`;
      else if (r.kind === "indent") msg = `<b>The first wrong line is ${line}:</b>${code} is in its place, but its indentation is wrong. Ask which block it belongs to.`;
      else if (r.kind === "extra") msg = `<b>${line[0].toUpperCase() + line.slice(1)} is extra:</b>${code}. The program is complete without it.`;
      else msg = st.prog.length ? `<b>The first ${st.prog.length === 1 ? "line is" : st.prog.length + " lines are"} right, but the program is not finished:</b> line ${r.index + 1} is missing.` : `<b>Your program is empty.</b> Add the lines it needs from the list of lines to choose from.`;
      let extra = "";
      if (st.fails % 2 === 0) {
        const gone = removeDistractor();
        if (gone) extra = `<p class="pz-removed">${icon("info")}<span>After two more tries, one line that does not belong has been taken away${gone.fromProgram ? " (it was in your program)" : ""}: <code>${hl(gone.item.code)}</code>.</span></p>`;
      }
      if (st.fails >= 2) E.solBtn.hidden = false;
      E.fb.innerHTML = `<p class="pz-verdict is-wrong">${icon("x-circle")}<span>${msg}</span></p>${extra}<p class="pz-tries small muted">Tries: ${st.tries}.</p>`;
      paint(null);
      emit("check", { ok: false, tries: st.tries, first: r });
      return r;
    }
    function showSolution(byRequest) {
      E.sol.innerHTML = (DSA.ui && DSA.ui.codeBlock ? String(DSA.ui.codeBlock(P.solutionCode(task), "java", { title: "Solution" })) : `<pre>${esc(P.solutionCode(task))}</pre>`)
        + ((task.distractors || []).length ? `<p class="pz-label">The lines that do not belong</p><ul class="pz-dis">${task.distractors.map(x => `<li><code>${hl(x.code)}</code>${x.defect && DSA.learn ? ` <span class="pz-defect">${icon("bug")}${esc(DSA.learn.defectLabel(x.defect))}</span>` : ""}<p class="mb-0">${esc(x.why || "")}</p></li>`).join("")}</ul>` : "");
      E.sol.hidden = false;
      E.solBtn.hidden = true;
      if (DSA.ui && DSA.ui.enhance) DSA.ui.enhance(E.sol);
      if (byRequest) { st.revealed = true; emit("reveal", {}); say("The solution is shown below the buttons."); }
    }
    function reset() {
      st.pool = items.map(x => x.id).filter(x => !st.removed.includes(x)).sort((a, b) => rank.get(a) - rank.get(b));
      st.prog = []; st.sp = 0; st.sg = 0; st.first = null;
      E.fb.innerHTML = "";
      paint("pool");
      say("All lines are back in the list of lines to choose from.");
    }

    on(root, "click", e => {
      const b = e.target.closest("[data-pz]");
      if (b && root.contains(b)) {
        const a = b.dataset.pz;
        const keep = () => { const again = q(`[data-pz="${a}"]`); if (again && !again.disabled) again.focus(); else q('[data-pz="check"]').focus(); };
        if (a === "add") { add(null); keep(); }
        else if (a === "up") { move(-1, null); keep(); }
        else if (a === "down") { move(1, null); keep(); }
        else if (a === "indent") { indent(1, null); keep(); }
        else if (a === "outdent") { indent(-1, null); keep(); }
        else if (a === "remove") { remove(null); keep(); }
        else if (a === "check") check();
        else if (a === "reset") reset();
        else if (a === "solution") { showSolution(true); const h = E.sol.querySelector("figure, pre"); if (h) { h.setAttribute("tabindex", "-1"); h.focus(); } }
        return;
      }
      const li = e.target.closest(".pz-line");
      if (!li || !root.contains(li)) return;
      if (li.parentElement === E.pool) {
        const k = st.pool.indexOf(li.dataset.id);
        // a second tap on the selected line adds it (touch screens have no double-click)
        if (k === st.sp && li.getAttribute("aria-selected") === "true" && e.detail === 1 && li.dataset.armed === "1") { add("pool"); return; }
        st.sp = k; paint("pool");
        const again = E.pool.children[st.sp];
        if (again) again.dataset.armed = "1";
      }
      else { st.sg = +li.dataset.k; paint("prog"); }
    });
    on(root, "dblclick", e => {
      const li = e.target.closest(".pz-line");
      if (li && li.parentElement === E.pool && li.isConnected) { st.sp = st.pool.indexOf(li.dataset.id); add("pool"); }
    });
    on(root, "keydown", e => {
      const li = e.target.closest && e.target.closest(".pz-line");
      if (!li || e.ctrlKey || e.metaKey) return;
      const inPool = li.parentElement === E.pool;
      const k = e.key;
      const n = inPool ? st.pool.length : st.prog.length;
      const sel = inPool ? "sp" : "sg";
      let handled = true;
      if (e.altKey && !inPool && (k === "ArrowUp" || k === "ArrowDown")) move(k === "ArrowUp" ? -1 : 1, "prog");
      else if (e.altKey) handled = false;
      else if (k === "ArrowDown") { st[sel] = Math.min(n - 1, st[sel] + 1); paint(inPool ? "pool" : "prog"); }
      else if (k === "ArrowUp") { st[sel] = Math.max(0, st[sel] - 1); paint(inPool ? "pool" : "prog"); }
      else if (k === "Home") { st[sel] = 0; paint(inPool ? "pool" : "prog"); }
      else if (k === "End") { st[sel] = n - 1; paint(inPool ? "pool" : "prog"); }
      else if (inPool && (k === "Enter" || k === " ")) add("pool");
      else if (!inPool && (k === "ArrowRight" || k === "]")) indent(1, "prog");
      else if (!inPool && (k === "ArrowLeft" || k === "[")) indent(-1, "prog");
      else if (!inPool && (k === "Delete" || k === "Backspace")) remove();
      else handled = false;
      if (handled) e.preventDefault();
    });

    paint(null);
    return {
      el: root,
      destroy() { clearTimeout(sayT); if (ac) ac.abort(); if (root.parentNode) root.parentNode.removeChild(root); },
      state: () => ({ program: st.prog.map(x => ({ id: x.id, code: codeOf(x.id), indent: x.indent })), pool: st.pool.slice(), tries: st.tries, fails: st.fails, solved: st.solved, removed: st.removed.slice(), revealed: st.revealed }),
      check, reset
    };
  };

  // ------------------------------------------------------------ fill the blanks
  function mountBlanks(container, o) {
    const task = o.task;
    const id = o.id || uid();
    const hLevel = Math.min(6, Math.max(2, o.headingLevel || 3));
    const blanks = task.blanks || [];
    const st = { tries: 0, fails: 0, solved: false, removed: blanks.map(() => []), revealed: false };
    const emit = (type, data) => { if (typeof o.onEvent === "function") { try { o.onEvent(Object.assign({ type }, data)); } catch (e) { console.error("DSA.widgets.parsons: onEvent failed", e); } } };
    const ac = typeof AbortController === "function" ? new AbortController() : null;
    const on = (node, type, f) => node.addEventListener(type, f, ac ? { signal: ac.signal } : false);
    const optionsOf = (b, i) => {
      const opts = (b.options || []).map(String);
      if (opts.length && !opts.includes(String(b.answer))) opts.push(String(b.answer));
      return seededOrder((o.seed || task.title || "blanks") + ":" + i, opts.length).map(k => opts[k]);
    };
    const control = (n) => {
      const b = blanks[n - 1];
      if (!b) return `<span class="pz-missing">[[${n}]]</span>`;
      const label = `Blank ${n} of ${blanks.length}`;
      if ((b.options || []).length) return `<span class="select-wrap pz-sel"><select class="select pz-blank" data-blank="${n - 1}" aria-label="${label}" data-testid="blank-${n}"><option value="">Blank ${n}…</option>${optionsOf(b, n - 1).map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("")}</select>${icon("chevron")}</span>`;
      const w = Math.max(4, Math.min(30, String(b.answer).length + 2));
      return `<input class="input pz-blank pz-blank-text" type="text" data-blank="${n - 1}" aria-label="${label}" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:${w + 2}ch" data-testid="blank-${n}">`;
    };
    const lines = P.parseBlanks(task.code);
    const root = document.createElement("section");
    root.className = "pz pz-blanks";
    root.setAttribute("aria-labelledby", id + "-title");
    root.setAttribute("data-testid", "blanks");
    root.innerHTML = `
<div class="pz-head"><p class="pz-eyebrow">Fill the blanks</p><h${hLevel} class="pz-title" id="${id}-title">${esc(o.title || task.title || "Complete the code")}</h${hLevel}></div>
<p class="pz-help">Choose or type what goes in each of the ${blanks.length === 1 ? "blank" : blanks.length + " blanks"}, then check. Spaces do not matter in typed answers.</p>
<div class="pz-code" role="group" aria-label="Code with ${blanks.length === 1 ? "one blank" : blanks.length + " blanks"}">${lines.map((parts, i) => `<div class="pz-cline"><span class="pz-cln" aria-hidden="true">${i + 1}</span><span class="pz-ctext">${parts.map(p => (p.blank != null ? control(p.blank) : hl(p.text))).join("") || " "}</span></div>`).join("")}</div>
<p class="btn-row pz-actions"><button type="button" class="btn btn-primary" data-pz="check" data-testid="blanks-check">${icon("check")}<span>Check the blanks</span></button><button type="button" class="btn btn-secondary" data-pz="solution" data-testid="blanks-solution-btn" hidden>${icon("eye")}<span>Show the solution</span></button></p>
<div class="pz-feedback" role="status" aria-live="polite" data-testid="blanks-feedback"></div>
<div class="pz-solution" data-testid="blanks-solution" hidden></div>
<div class="pz-print print-only"><p><b>Solution</b></p><pre class="pz-print-code">${esc(P.blanksSolution(task))}</pre></div>`;
    if (container.replaceChildren) container.replaceChildren(root); else { container.innerHTML = ""; container.appendChild(root); }
    const q = s => root.querySelector(s);
    const ctl = i => root.querySelector(`[data-blank="${i}"]`);
    const fb = q(".pz-feedback"), sol = q(".pz-solution"), solBtn = q('[data-pz="solution"]');
    function values() { return blanks.map((b, i) => { const c = ctl(i); return c ? c.value : ""; }); }
    function showSolution(byRequest) {
      sol.innerHTML = (DSA.ui && DSA.ui.codeBlock ? String(DSA.ui.codeBlock(P.blanksSolution(task), "java", { title: "Solution" })) : `<pre>${esc(P.blanksSolution(task))}</pre>`)
        + `<ol class="pz-why">${blanks.map((b, i) => `<li><b>Blank ${i + 1}:</b> <code>${esc(b.answer)}</code>${b.why ? ` · ${esc(b.why)}` : ""}</li>`).join("")}</ol>`;
      sol.hidden = false; solBtn.hidden = true;
      if (DSA.ui && DSA.ui.enhance) DSA.ui.enhance(sol);
      if (byRequest) { st.revealed = true; emit("reveal", {}); }
    }
    function check() {
      st.tries++;
      const r = P.evaluateBlanks(task, values());
      root.querySelectorAll(".pz-blank").forEach(c => { c.removeAttribute("aria-invalid"); c.classList.remove("is-wrong", "is-right"); });
      if (r.ok) {
        st.solved = true;
        root.querySelectorAll(".pz-blank").forEach(c => c.classList.add("is-right"));
        fb.innerHTML = `<p class="pz-verdict is-right">${icon("check-circle")}<span><b>Correct.</b> Every blank is right${st.tries > 1 ? ` (${st.tries} tries)` : " (first try)"}.</span></p>`;
        emit("check", { ok: true, tries: st.tries, first: null });
        emit("solved", { tries: st.tries });
        showSolution(false);
        return r;
      }
      st.fails++;
      const c = ctl(r.first);
      if (c) { c.setAttribute("aria-invalid", "true"); c.classList.add("is-wrong"); }
      const empty = r.per[r.first] === null;
      let extra = "";
      if (st.fails % 2 === 0) {
        const b = blanks[r.first], sel = c && c.tagName === "SELECT" ? c : null;
        if (b && sel) {
          const wrong = Array.from(sel.options).filter(op => op.value && op.value !== String(b.answer) && op.value !== sel.value);
          const pick = wrong[0] || Array.from(sel.options).find(op => op.value && op.value !== String(b.answer));
          if (pick && sel.options.length > 3) {
            st.removed[r.first].push(pick.value);
            const was = pick.selected;
            pick.remove();
            if (was) sel.value = "";
            extra = `<p class="pz-removed">${icon("info")}<span>After two more tries, one wrong choice was taken out of blank ${r.first + 1}: <code>${esc(pick.value)}</code>.</span></p>`;
            emit("removed", { code: pick.value });
          }
        }
      }
      if (st.fails >= 2) solBtn.hidden = false;
      fb.innerHTML = `<p class="pz-verdict is-wrong">${icon("x-circle")}<span><b>Blank ${r.first + 1} is the first one that is ${empty ? "still empty" : "not right yet"}.</b> ${r.per.filter(v => v === true).length} of ${blanks.length} are right.</span></p>${extra}<p class="pz-tries small muted">Tries: ${st.tries}.</p>`;
      emit("check", { ok: false, tries: st.tries, first: { index: r.first, kind: empty ? "empty" : "wrong" } });
      if (c) c.focus();
      return r;
    }
    on(root, "click", e => {
      const b = e.target.closest("[data-pz]");
      if (!b || !root.contains(b)) return;
      if (b.dataset.pz === "check") check();
      else if (b.dataset.pz === "solution") showSolution(true);
    });
    on(root, "keydown", e => {
      if (e.key === "Enter" && e.target.classList && e.target.classList.contains("pz-blank-text")) { e.preventDefault(); check(); }
    });
    on(root, "change", e => { if (e.target.classList && e.target.classList.contains("pz-blank")) { e.target.removeAttribute("aria-invalid"); e.target.classList.remove("is-wrong"); } });
    return {
      el: root,
      destroy() { if (ac) ac.abort(); if (root.parentNode) root.parentNode.removeChild(root); },
      state: () => ({ values: values(), tries: st.tries, fails: st.fails, solved: st.solved, revealed: st.revealed }),
      check
    };
  }
})();
