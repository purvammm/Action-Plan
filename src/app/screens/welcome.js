/* welcome.js · #/welcome, the first run: name, start date, pace (with projected length),
 * optional interview date, optional placement checks for M1–M9, the weekly routine side by
 * side, the integrity statement. Saving sets profile.onboarded and goes to #/today. It also
 * offers to restore a backup (for a second device). Re-opening it later edits the same fields. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;

  const PACE_TEXT = {
    light: "For busy months: a session on alternate weekdays, plus the weekend.",
    standard: "The course as designed: one session every weekday evening, plus the weekend.",
    intensive: "For a sprint before interviews: two sessions on most days."
  };
  const DAY_ORDER = U.DAY_KEYS;

  /** Option cards for the named paces, plus "Custom" when the learner already set one in Settings. */
  function paceCards(settings, start) {
    const paces = DSA.course.paces();
    const ids = ["light", "standard", "intensive"].filter(id => paces[id]);
    if (settings.pace === "custom") ids.push("custom");
    return ids.map(id => {
      const shape = DSA.course.weekShape(Object.assign({}, settings, { pace: id }));
      const p = id === "custom" ? { label: "Custom", perWeek: shape.perWeek } : paces[id];
      const est = DSA.course.estimate(Object.assign({}, settings, { pace: id }), start);
      const selected = settings.pace;
      return html`<label class="option-card"><input type="radio" name="pace" value="${id}"${id === selected ? raw(" checked") : ""} aria-describedby="pace-${id}-meta"><span class="option-card-body">
          <span class="option-card-title">${p.label}</span>
          <span class="option-card-figures" id="pace-${id}-meta"><b class="nowrap">${p.perWeek} sessions a week</b>${est.weeks ? html` · <span class="nowrap">about ${est.weeks} weeks</span>` : ""}${est.finish ? html`<span class="option-card-finish">Finish around <span class="nowrap" data-finish="${id}">${U.fmtDate(est.finish, { noWeekday: true })}</span></span>` : ""}</span>
          <span class="option-card-meta">${id === "custom" ? "Your own sessions per day and rest days, set in Settings." : PACE_TEXT[id] || ""}</span>
        </span></label>`;
    });
  }

  /** The week at each pace, side by side (from outline.paces; the weekly day is Saturday). */
  function routineTable(selected) {
    const paces = DSA.course.paces();
    const ids = ["light", "standard", "intensive"].filter(id => paces[id]);
    const cell = (id, day) => {
      const n = +paces[id].days[day] || 0;
      if (day === "sat") return n >= 2 ? `Weekly session + retry and repair${n > 2 ? ` + ${n - 2} more` : ""}` : `${n} session${n === 1 ? "" : "s"}`;
      return n ? `${n} session${n === 1 ? "" : "s"}` : "Rest";
    };
    const total = DSA.course.totalSessions() || 175;
    const head = ids.map(id => html`<th scope="col"${id === selected ? raw(' class="is-selected"') : ""}>${paces[id].label}${id === selected ? html`<span class="badge badge-accent">Your pace</span>` : ""}</th>`);
    const rows = DAY_ORDER.map(day => html`<tr><th scope="row">${U.DAY_NAMES[day]}</th>${ids.map(id => html`<td${id === selected ? raw(' class="is-selected"') : ""}>${cell(id, day)}</td>`)}</tr>`);
    const foot = [
      ["Sessions a week", id => paces[id].perWeek],
      ["Module sessions a week", id => DSA.course.weekShape({ pace: id, weeklyDay: "sat" }).moduleSlots],
      ["Course length", id => `About ${Math.round(total / Math.max(1, DSA.course.weekShape({ pace: id, weeklyDay: "sat" }).moduleSlots))} weeks`]
    ].map(([label, f]) => html`<tr class="routine-total"><th scope="row">${label}</th>${ids.map(id => html`<td class="tabular${id === selected ? " is-selected" : ""}">${f(id)}</td>`)}</tr>`);
    return html`<div class="table-wrap routine" role="region" aria-label="Your week at each pace"><table class="table"><caption class="sr-only">Sessions on each day of the week at the Light, Standard and Intensive paces</caption><thead><tr><th scope="col">Day</th>${head}</tr></thead><tbody>${rows}${foot}</tbody></table></div>`;
  }

  function sessionTable() {
    const rows = [
      ["Pattern lesson", "Review (10) · lesson with a trace (25) · completion task (10) · first problem (15)", "Weekdays"],
      ["Practice", "Review (10) · one problem on the time ladder (up to 40) · debrief (10)", "Weekdays; the 60-minute cap applies at weekends"],
      ["Weekly session", "Statement-to-pattern drill (5) · a mixed set, mock or OA simulation (45–55) · debrief", "Saturday"],
      ["Retry and repair", "Due code retries from a blank editor (12–15 each) · a fresh variant or a tracing drill", "Saturday"],
      ["Checkpoint", "Timed problems · templates from a blank editor or a hand trace · a recorded explanation (about 60)", "End of each phase"]
    ];
    return ui.table({
      caption: "What one session looks like",
      columns: [{ key: 0, label: "Session", rowHeader: true }, { key: 1, label: "Blocks (minutes)" }, { key: 2, label: "When" }],
      rows
    });
  }

  function view(d) {
    const s = d.settings, p = d.profile;
    const early = DSA.course.modules().filter(m => m.num <= 9);
    const total = DSA.course.totalSessions() || 175;
    const returning = p.onboarded;
    return html`
      <div class="welcome">
        <header class="page-head welcome-hero">
          <p class="eyebrow">${returning ? "Your setup" : "Welcome"}</p>
          <h1 class="page-title" tabindex="-1">${returning ? "Change your setup" : "DSA Mastery in Java"}</h1>
          <p class="lead">From shaky fundamentals to solving an unseen medium in clean Java in about 25–30 minutes, with understanding. About 60 minutes on weekday evenings, ${total} sessions in all. Everything stays on this device.</p>
          <ul class="welcome-facts" role="list">
            <li>${ui.icon("learn")}<span><b class="num">${DSA.course.modules().length || 28}</b> modules in 7 phases</span></li>
            <li>${ui.icon("timer")}<span><b>60-minute</b> sessions with a focus timer</span></li>
            <li>${ui.icon("lock")}<span><b>Offline</b>: no account, no network</span></li>
          </ul>
        </header>

        ${returning ? "" : html`<div class="card card-soft welcome-restore">
          <div class="split"><div class="grow"><h2 class="h-sm">Moving from another device?</h2><p class="muted mb-0">Import a backup file exported from Settings on your other device, and carry on where you left off.</p></div>
          <span><input type="file" id="welcome-restore-file" accept=".json,application/json" class="file-input" data-testid="welcome-restore-file"><label class="btn btn-secondary" for="welcome-restore-file">${ui.icon("upload")}Import a backup</label></span></div>
        </div>`}

        <form class="form welcome-form" id="welcome-form" novalidate data-testid="welcome-form">
          <section class="card welcome-step" aria-labelledby="w-you">
            <h2 id="w-you"><span class="step-num" aria-hidden="true">1</span>About you</h2>
            <div class="field-row">
              ${ui.field({ id: "w-name", name: "name", label: "Your name", value: p.name, attrs: { autocomplete: "given-name", maxlength: 60 } })}
              ${ui.field({ id: "w-start", name: "startDate", type: "date", label: "Start date", value: p.startDate, hint: raw(`Week 1 runs Monday to Sunday: it starts on <span data-week1>${esc(U.fmtDate(U.weekStart(p.startDate)))}</span>.`) })}
            </div>
          </section>

          <section class="card welcome-step" aria-labelledby="w-pace">
            <h2 id="w-pace"><span class="step-num" aria-hidden="true">2</span>Pace</h2>
            <p class="muted">Every week has a weekly session and a retry-and-repair session on Saturday; the other sessions work through the modules in order. Nothing is locked, and you can change the pace, add rest days or quiet weeks in Settings at any time.</p>
            <fieldset><legend class="sr-only">Pace</legend><div class="option-cards" id="w-pace-cards">${paceCards(s, p.startDate)}</div></fieldset>
          </section>

          <section class="card welcome-step" aria-labelledby="w-week">
            <h2 id="w-week"><span class="step-num" aria-hidden="true">3</span>Your week, side by side</h2>
            <div id="w-routine">${routineTable(s.pace)}</div>
            <h3 class="mt-4">What one session looks like</h3>
            ${sessionTable()}
          </section>

          <section class="card welcome-step" aria-labelledby="w-iv">
            <h2 id="w-iv"><span class="step-num" aria-hidden="true">4</span>Interview date <span class="opt muted">(optional)</span></h2>
            ${ui.field({ id: "w-interview", name: "interviewDate", type: "date", label: "Interview date", optional: true, value: s.interviewDate || "", hint: `In the last ${s.interviewWeeks} weeks before it, new lessons slow down and mocks, OA simulations and revision take their place. Leave it empty if you have no date yet.` })}
          </section>

          <section class="card welcome-step" aria-labelledby="w-place">
            <h2 id="w-place"><span class="step-num" aria-hidden="true">5</span>Already know some of it? <span class="opt muted">(optional)</span></h2>
            <p class="muted">Choose the modules you want to test out of. Each check takes about 20 minutes: one trace, one template from a blank editor and one timed problem. Passing marks the module's lessons as tested out; you can still open them.</p>
            <fieldset><legend class="sr-only">Modules to test out of</legend><div class="checks placement-list">${early.map(m => ui.check({ id: "w-pl-" + m.id, name: "placement", value: m.id, checked: !!(d.placement[m.id] && d.placement[m.id].planned), label: html`<b>M${m.num}</b> ${m.title}` }))}</div></fieldset>
          </section>

          <section class="card welcome-step" aria-labelledby="w-int">
            <h2 id="w-int"><span class="step-num" aria-hidden="true">6</span>How you will practise</h2>
            ${ui.callout("info", html`<p>I practise without AI assistants, solution videos or editorials during attempts, OA simulations and mock interviews. The only exception is the labelled AI-assistant simulation in Module 28.</p><p>I log hints and outcomes honestly: if I looked, it counts as a hint. A result counts as “Passed (local run)” only when my own code printed the RESULT line.</p><p class="mb-0">I explain my reasoning out loud, write the invariant before the loop, and retry from a blank editor when the schedule says so.</p>`, { title: "Integrity statement", icon: "shield" })}
            <div class="field" id="w-agree-field">
              ${ui.check({ id: "w-agree", name: "agree", checked: !!p.integrityAt, label: "I will practise this way", required: true })}
              <p class="field-error" id="w-agree-err" hidden>${ui.icon("alert")}<span>Tick the box to confirm the integrity statement.</span></p>
            </div>
          </section>

          <div class="welcome-submit">
            <button type="submit" class="btn btn-primary btn-lg" data-testid="welcome-start">${returning ? "Save and go to Today" : "Start the course"}${ui.icon("arrow-right")}</button>
            <p class="muted small mb-0" id="w-summary" aria-live="polite"></p>
          </div>
        </form>
      </div>`;
  }

  function render(root, args, ctx) {
    const d = DSA.store.data;
    root.innerHTML = String(view(d));
    const form = root.querySelector("#welcome-form");
    const $f = s => form.querySelector(s);

    function current() {
      const fd = new FormData(form);
      return {
        name: String(fd.get("name") || "").trim(),
        startDate: String(fd.get("startDate") || ""),
        pace: String(fd.get("pace") || "standard"),
        interviewDate: String(fd.get("interviewDate") || ""),
        placement: fd.getAll("placement").map(String),
        agree: !!$f("#w-agree").checked
      };
    }
    function refreshDerived() {
      const v = current();
      const start = U.isISODate(v.startDate) ? v.startDate : U.todayISO();
      const w1 = root.querySelector("[data-week1]");
      if (w1) w1.textContent = U.fmtDate(U.weekStart(start));
      for (const id of ["light", "standard", "intensive", "custom"]) {
        const el = root.querySelector(`[data-finish="${id}"]`);
        const est = DSA.course.estimate(Object.assign({}, d.settings, { pace: id }), start);
        if (el && est.finish) el.textContent = U.fmtDate(est.finish, { noWeekday: true });
      }
      root.querySelector("#w-routine").innerHTML = String(routineTable(v.pace));
      const est = DSA.course.estimate(Object.assign({}, d.settings, { pace: v.pace, interviewDate: U.isISODate(v.interviewDate) ? v.interviewDate : null }), start);
      const paces = DSA.course.paces();
      const name = v.pace === "custom" ? "Custom" : paces[v.pace] && paces[v.pace].label;
      root.querySelector("#w-summary").textContent = name && est.finish ? `${name} pace from ${U.fmtDate(start)}: about ${est.weeks} weeks, finishing around ${U.fmtDate(est.finish)}.` : "";
    }
    function validate(v) {
      let first = null;
      const fail = (input, msg) => { ui.fieldError(input, msg); if (!first) first = input; };
      ui.fieldError($f("#w-name"), null); ui.fieldError($f("#w-start"), null); ui.fieldError($f("#w-interview"), null);
      if (!v.name) fail($f("#w-name"), "Enter the name the course should use.");
      if (!U.isISODate(v.startDate)) fail($f("#w-start"), "Enter a start date, for example today.");
      if (v.interviewDate && !U.isISODate(v.interviewDate)) fail($f("#w-interview"), "Enter a valid date or leave it empty.");
      else if (v.interviewDate && U.isISODate(v.startDate) && U.diffDays(v.startDate, v.interviewDate) < 7) fail($f("#w-interview"), "The interview date should be at least a week after the start date.");
      const agreeErr = root.querySelector("#w-agree-err"), agree = $f("#w-agree");
      agreeErr.hidden = v.agree;
      if (!v.agree) { agree.setAttribute("aria-invalid", "true"); agree.setAttribute("aria-describedby", "w-agree-err"); if (!first) first = agree; }
      else { agree.removeAttribute("aria-invalid"); agree.removeAttribute("aria-describedby"); }
      return first;
    }

    U.on(form, "change", refreshDerived, { signal: ctx.signal });
    U.on(form, "input", "#w-start, #w-interview", refreshDerived, { signal: ctx.signal });
    U.on(form, "submit", e => {
      e.preventDefault();
      const v = current();
      const bad = validate(v);
      if (bad) { bad.focus(); ui.announce("Please correct the highlighted fields."); return; }
      const early = DSA.course.modules().filter(m => m.num <= 9).map(m => m.id);
      DSA.store.update(dd => {
        dd.profile.name = v.name.slice(0, 60);
        dd.profile.startDate = v.startDate;
        dd.profile.onboarded = true;
        dd.profile.integrityAt = dd.profile.integrityAt || U.todayISO();
        dd.settings.pace = v.pace;
        dd.settings.interviewDate = v.interviewDate || null;
        for (const mid of early) {
          const want = v.placement.includes(mid), cur = dd.placement[mid];
          if (want) dd.placement[mid] = Object.assign({ passed: false }, cur, { planned: true });
          else if (cur && !cur.passed && !cur.at) delete dd.placement[mid];
          else if (cur) cur.planned = false;
        }
      }, { now: true, reason: "onboarding" });
      ui.toast(d.profile.onboarded ? "Setup saved." : `Welcome, ${v.name}. Your plan is ready.`, "ok");
      DSA.router.go("#/today");
    }, { signal: ctx.signal });

    // restoring a backup on a new device
    const file = root.querySelector("#welcome-restore-file");
    if (file) U.on(file, "change", async () => {
      const f = file.files && file.files[0];
      file.value = "";
      if (!f) return;
      const ok = await DSA.backup.restoreFlow(f, { mergeAllowed: false });
      if (ok) DSA.router.go(DSA.store.data.profile.onboarded ? "#/today" : "#/welcome");
    }, { signal: ctx.signal });

    refreshDerived();
  }

  DSA.router.register("welcome", render, { title: "Welcome", nav: null });
})();
