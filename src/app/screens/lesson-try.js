/* lesson-try.js · "Try it" on the lesson page (brief B4.6, AUTHORING §4.3). Task types:
 *   predict  a typed answer, checked tolerantly against answer and accept
 *   choose   one option; every option's why is shown after the commit
 *   fixbug   the buggy code and a box for the fixed line, checked as code
 *   fill     code with a ___ blank and a box for it, checked as code
 *   order    items to put in order with Up and Down buttons
 *   write    free text, compared with the model answer by the learner: "Self-checked"
 * The learner commits before anything is revealed. Answers are saved to
 * state.lessons[lid].tryIt[i] = { a, ok } (write tasks: { a, ok, self }), so the committed state
 * comes back after a reload; "Try again" clears one task. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;
  const L = (DSA.learn = DSA.learn || {});

  const KIND = {
    predict: { label: "Predict", icon: "eye" },
    choose: { label: "Choose", icon: "check-circle" },
    fixbug: { label: "Fix the bug", icon: "bug" },
    fill: { label: "Fill the blank", icon: "edit" },
    order: { label: "Put it in order", icon: "arrow-down" },
    write: { label: "Write it", icon: "edit" }
  };
  /** A task the page can show: a known type with the fields that type needs. */
  const validTask = t => !!t && KIND[t.type] && (t.type !== "choose" || (Array.isArray(t.options) && t.options.length > 1)) && (t.type !== "order" || (Array.isArray(t.items) && t.items.length > 1)) && (!["predict", "fixbug", "fill", "write"].includes(t.type) || (t.answer != null && String(t.answer).trim() !== ""));
  const accepts = t => [t.answer].concat(t.accept || []).filter(x => x != null && String(x).trim() !== "");
  const seed = (lid, i) => `${lid}:try:${i}`;

  /** Whether a committed answer is right: true, false, or null when nothing usable was given. */
  function judge(t, a) {
    const Q = DSA.quiz;
    if (t.type === "predict") return Q.matchText(a, accepts(t));
    if (t.type === "fixbug" || t.type === "fill") return Q.matchCode(a, accepts(t));
    if (t.type === "choose") return Number.isInteger(a) && t.options[a] ? !!t.options[a].ok : null;
    if (t.type === "order") return Array.isArray(a) && a.length === t.items.length ? a.every((k, p) => t.items[k] === t.items[p]) : null;
    if (t.type === "write") return String(a || "").trim() ? true : null;
    return null;
  }
  L.tryJudge = judge;

  function controlHTML(lid, t, i, saved) {
    const id = `try-${i}`;
    const a = saved ? saved.a : undefined;
    const dis = saved ? raw(" disabled") : "";
    if (t.type === "predict") return html`<div class="field"><label class="label" for="${id}-in">Your prediction</label><input class="input ln-try-input" id="${id}-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${a == null ? "" : a}" data-testid="try-input-${i}"${dis}></div>`;
    if (t.type === "fixbug") return html`<div class="field"><label class="label" for="${id}-in">The fixed line</label><p class="hint" id="${id}-hint">Type the line as it should read. Spaces do not matter.</p><input class="input ln-try-input mono" id="${id}-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="${id}-hint" value="${a == null ? "" : a}" data-testid="try-input-${i}"${dis}></div>`;
    if (t.type === "fill") return html`<div class="field"><label class="label" for="${id}-in">What goes in the blank (<code>___</code>)?</label><input class="input ln-try-input mono" id="${id}-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${a == null ? "" : a}" data-testid="try-input-${i}"${dis}></div>`;
    if (t.type === "write") return html`<div class="field"><label class="label" for="${id}-in">Your answer</label><p class="hint" id="${id}-hint">Write it before you look. You compare it with the model answer yourself.</p><textarea class="textarea ln-try-input" id="${id}-in" rows="4" aria-describedby="${id}-hint" data-testid="try-input-${i}"${dis}>${a == null ? "" : a}</textarea></div>`;
    if (t.type === "choose") {
      return html`<fieldset class="ln-try-opts"><legend class="sr-only">Options</legend>${t.options.map((o, k) => html`<label class="qz-opt"><input type="radio" name="${id}-opt" value="${k}"${a === k ? raw(" checked") : ""}${dis} data-testid="try-opt-${i}-${k}"><span class="qz-opt-t">${L.rich(o.t)}</span></label>`)}</fieldset>`;
    }
    if (t.type === "order") {
      const valid = Array.isArray(a) && a.length === t.items.length;
      return raw(DSA.quiz.orderListHTML(id + "-order", t.items, valid ? a : DSA.quiz.orderFor(seed(lid, i), t.items.length), { label: "Items to order" }));
    }
    return "";
  }

  function revealHTML(t, i, saved) {
    const ok = saved.ok;
    if (t.type === "write") {
      const self = saved.self;
      return html`<p class="ln-try-verdict is-self">${ui.icon("info")}<span><b>Self-checked.</b> Compare your answer with the model answer below.</span></p>
        <div class="ln-model"><p class="ln-model-title">Model answer</p>${L.prose(t.answer)}</div>
        ${t.explain ? L.prose(t.explain, "ln-try-explain") : ""}
        <fieldset class="ln-self" data-self="${i}"><legend class="label">How close was yours?</legend>
          <div class="seg seg-sm">${[["yes", "It had the key points"], ["partly", "Some of them"], ["no", "Not yet"]].map(([v, label]) => html`<label class="seg-opt"><input type="radio" name="try-${i}-self" value="${v}"${self === v ? raw(" checked") : ""} data-testid="try-self-${i}-${v}"><span>${label}</span></label>`)}</div>
        </fieldset>`;
    }
    const verdict = ok ? html`<p class="ln-try-verdict is-right">${ui.icon("check-circle")}<span><b>Right.</b></span></p>` : html`<p class="ln-try-verdict is-wrong">${ui.icon("x-circle")}<span><b>Not quite.</b>${t.type === "predict" || t.type === "fixbug" || t.type === "fill" ? html` The answer is <code>${t.answer}</code>.` : ""}</span></p>`;
    let body = "";
    if (t.type === "choose") {
      body = html`<ul class="qz-why">${t.options.map((o, k) => html`<li class="${o.ok ? "is-ok" : "is-no"}${saved.a === k ? " is-chosen" : ""}"><p class="qz-why-head">${ui.icon(o.ok ? "check" : "x")}<span class="qz-why-tag">${o.ok ? "Right answer" : "Wrong answer"}${saved.a === k ? " · your choice" : ""}</span></p><p class="qz-why-t">${L.rich(o.t)}</p>${o.why ? html`<p class="qz-why-x">${L.rich(o.why)}</p>` : ""}</li>`)}</ul>`;
    } else if (t.type === "order") {
      body = html`<p class="mb-2"><b>The right order:</b></p><ol class="qz-fb-order">${t.items.map(x => html`<li>${L.rich(x)}</li>`)}</ol>`;
    } else if (t.type === "fixbug" || t.type === "fill") {
      const fixed = t.type === "fill" && t.code ? String(t.code).replace("___", t.answer) : null;
      body = fixed ? ui.codeBlock(fixed, "java", { title: "Completed code", copy: false }) : "";
    }
    return html`${verdict}${body}${t.explain ? L.prose(t.explain, "ln-try-explain") : ""}`;
  }

  /** The answer as printed (printing shows every answer, committed or not). */
  function printHTML(t) {
    let body = "";
    if (t.type === "predict" || t.type === "fixbug" || t.type === "fill") body = html`<p><b>Answer:</b> <code>${t.answer}</code></p>`;
    else if (t.type === "choose") body = html`<ul class="qz-why">${t.options.map(o => html`<li class="${o.ok ? "is-ok" : "is-no"}"><p class="qz-why-head"><span class="qz-why-tag">${o.ok ? "Right answer" : "Wrong answer"}</span></p><p class="qz-why-t">${L.rich(o.t)}</p>${o.why ? html`<p class="qz-why-x">${L.rich(o.why)}</p>` : ""}</li>`)}</ul>`;
    else if (t.type === "order") body = html`<p class="mb-2"><b>The right order:</b></p><ol class="qz-fb-order">${t.items.map(x => html`<li>${L.rich(x)}</li>`)}</ol>`;
    else if (t.type === "write") body = html`<div class="ln-model"><p class="ln-model-title">Model answer</p>${L.prose(t.answer)}</div>`;
    return html`${body}${t.explain ? L.prose(t.explain, "ln-try-explain") : ""}`;
  }

  function taskHTML(lid, t, i, saved) {
    const k = KIND[t.type];
    const committed = !!saved;
    return html`<article class="ln-task${committed ? " is-done" : ""}" id="try-${i}" data-task="${i}" data-type="${t.type}" aria-labelledby="try-${i}-h" data-testid="try-${i}">
      <h3 class="ln-task-h" id="try-${i}-h"><span class="ln-task-n" aria-hidden="true">${i + 1}</span><span>${k.label}</span>${t.type === "write" ? ui.badge("Self-checked", "info") : ""}</h3>
      ${L.prose(t.q)}
      ${t.code ? ui.codeBlock(t.code, "java", { title: t.type === "fixbug" ? "The buggy code" : "The code", copy: t.type !== "fill" }) : ""}
      <form class="ln-try-form" data-form="try" data-i="${i}" novalidate>
        ${controlHTML(lid, t, i, saved)}
        <p class="ln-try-err" data-err="${i}" hidden></p>
        <p class="btn-row mb-0">${committed ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="try-again" data-i="${i}" data-testid="try-again-${i}">${ui.icon("reset")}<span>Try again</span></button>` : html`<button type="submit" class="btn btn-primary btn-sm" data-testid="try-check-${i}">${ui.icon("check")}<span>${t.type === "write" ? "Show the model answer" : "Check"}</span></button>`}</p>
      </form>
      <div class="ln-reveal" data-reveal="${i}" data-testid="try-reveal-${i}" aria-live="polite"${committed ? "" : raw(" hidden")}>${committed ? revealHTML(t, i, saved) : ""}</div>
      ${committed ? "" : html`<div class="ln-reveal-print print-only">${printHTML(t)}</div>`}
    </article>`;
  }

  /** The Try it section body (tasks of unknown types are skipped). */
  L.tryHTML = function (lid, tasks) {
    const list = (tasks || []).map((t, i) => [t, i]).filter(([t]) => validTask(t));
    if (!list.length) return html`<p class="muted">This lesson has no tasks yet.</p>`;
    const st = L.lessonState(lid).tryIt || {};
    return html`<p class="ln-intro">Commit an answer first; the explanation appears after you check. Your answers are saved.</p><div class="ln-tasks">${list.map(([t, i]) => taskHTML(lid, t, i, st[i] || null))}</div>`;
  };

  /** Wires the tasks of a lesson under root. */
  L.bindTry = function (root, lid, tasks, signal) {
    const box = i => root.querySelector(`.ln-task[data-task="${i}"]`);
    const rerender = (i, focusSel) => {
      const el = box(i);
      if (!el) return;
      const saved = (L.lessonState(lid).tryIt || {})[i] || null;
      const fresh = U.frag(taskHTML(lid, tasks[i], i, saved));
      el.replaceWith(fresh);
      ui.enhance(fresh);
      const f = focusSel ? fresh.querySelector(focusSel) : null;
      if (f) f.focus();
    };
    function readAnswer(form, t) {
      if (t.type === "choose") { const r = form.querySelector("input[type=radio]:checked"); return r ? +r.value : null; }
      if (t.type === "order") return DSA.quiz.orderValue(form.querySelector(".qz-order"));
      const inp = form.querySelector(".ln-try-input");
      return inp ? inp.value.slice(0, 600) : "";
    }
    U.on(root, "click", "[data-move]", (e, b) => { if (b.closest(".ln-task") && !b.closest(".ln-task.is-done")) DSA.quiz.moveOrderItem(b); }, { signal });
    U.on(root, "submit", "form[data-form=try]", (e, form) => {
      e.preventDefault();
      const i = +form.dataset.i, t = tasks[i];
      const a = readAnswer(form, t);
      const ok = judge(t, a);
      const err = form.querySelector("[data-err]");
      if (ok === null) {
        err.textContent = t.type === "choose" ? "Choose an option first." : "Type your answer first.";
        err.hidden = false;
        const f = form.querySelector("input, textarea");
        if (f) f.focus();
        return;
      }
      const rec = t.type === "write" ? { a: String(a).trim().slice(0, 600), ok: null, self: null } : { a: typeof a === "string" ? a.trim() : a, ok };
      L.updateLesson(lid, r => { r.tryIt = Object.assign({}, r.tryIt, { [i]: rec }); });
      rerender(i, ".ln-reveal");
      const rev = box(i) && box(i).querySelector(".ln-reveal");
      if (rev) { rev.setAttribute("tabindex", "-1"); rev.focus(); }
      ui.announce(t.type === "write" ? "The model answer is shown. Say how close yours was." : ok ? "Right." : "Not quite. The explanation is shown.");
    }, { signal });
    U.on(root, "change", ".ln-self input[type=radio]", (e, r) => {
      const i = +r.closest(".ln-self").dataset.self;
      const v = r.value;
      L.updateLesson(lid, rr => { const cur = (rr.tryIt || {})[i] || {}; rr.tryIt = Object.assign({}, rr.tryIt, { [i]: Object.assign({}, cur, { self: v, ok: v === "yes" }) }); });
      ui.announce("Saved as self-checked.");
    }, { signal });
    U.on(root, "click", "[data-act=try-again]", (e, b) => {
      const i = +b.dataset.i;
      L.updateLesson(lid, r => { if (r.tryIt) { const x = Object.assign({}, r.tryIt); delete x[i]; r.tryIt = x; } });
      rerender(i, "input:not([type=hidden]), textarea, .qz-order button");
      ui.announce("Cleared. Answer again.");
    }, { signal });
    U.on(root, "input", ".ln-try-input", (e, inp) => { const f = inp.closest("form"); const err = f && f.querySelector("[data-err]"); if (err) err.hidden = true; }, { signal });
  };
})();
