/* today.js · #/today (brief B2, ARCHITECTURE §10): the day number and date, the phase and
 * module, today's sessions at the chosen pace with Start session, due reviews (cards, idea
 * retries, code retries with the backlog), the streak with "never miss twice", minutes today,
 * the end-of-day note, the Welcome-back card after missed days, the side-by-side routine and,
 * in maintenance mode, the maintenance plan.
 * Also DSA.planView: small view helpers shared by the plan screens (kind labels and icons,
 * status badges, session links). */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;

  // ================================================================ DSA.planView
  const KIND = {
    lesson: { label: "Pattern lesson", icon: "learn" }, practice: { label: "Practice", icon: "practice" },
    diagnostic: { label: "Diagnostic", icon: "check-circle" }, checkpoint: { label: "Checkpoint", icon: "check-circle" },
    assessment: { label: "Final OA simulation", icon: "shield" }, placement: { label: "Placement check", icon: "check" },
    weekly: { label: "Weekly session", icon: "calendar" }, repair: { label: "Retry and repair", icon: "refresh" },
    interview: { label: "Interview mode", icon: "interview" }, maintenance: { label: "Maintenance", icon: "refresh" },
    catchup: { label: "Catch-up review", icon: "timer" }
  };
  const SUB = { mixed: "Mixed set", mock: "Mock interview", oa: "OA simulation", revision: "Revision", fresh: "Fresh problems" };
  const kindLabel = it => (it && it.kind === "weekly" && it.sub ? `Weekly ${SUB[it.sub].toLowerCase()}` : it && it.sub && SUB[it.sub] && it.kind !== "maintenance" ? SUB[it.sub] : (KIND[it && it.kind] || {}).label || "Session");
  const kindIcon = it => (it && it.sub === "mock" ? "interview" : it && it.sub === "oa" ? "shield" : (KIND[it && it.kind] || {}).icon || "calendar");
  const href = id => "#/session/" + encodeURIComponent(id);
  /** A status badge with an icon and text (never colour alone). */
  function statusBadge(it, opts = {}) {
    const st = it.status;
    if (st === "done") return ui.badge(opts.short ? "Done" : `Done${it.doneDate && it.doneDate !== it.date ? " " + U.fmtShort(it.doneDate) : ""}`, "ok", { icon: "check" });
    if (st === "tested-out") return ui.badge("Tested out", "ok", { icon: "check" });
    if (st === "partial") return ui.badge("In progress", "info", { icon: "timer" });
    if (st === "today") return ui.badge("Today", "accent", { icon: "today" });
    if (st === "missed") return ui.badge("Missed", "bad", { icon: "x" });
    if (st === "rest") return ui.badge("Rest", "neutral", { icon: "coffee" });
    if (st === "unscheduled") return ui.badge("Not scheduled", "neutral");
    return ui.badge(it.date ? U.fmtShort(it.date) : "Planned", "neutral", { icon: "calendar" });
  }
  const STATUS_TEXT = { done: "Done", partial: "Partly done", missed: "Missed", rest: "Rest", today: "Today", planned: "Planned", free: "Free", none: "Before the start" };
  /** A compact session row: icon, title link, kind and minutes, status. */
  function sessionRow(it, opts = {}) {
    return html`<li class="pv-row" data-testid="${opts.testid || "plan-item"}" data-id="${it.id}" data-status="${it.status}">
      <span class="pv-icon" aria-hidden="true">${ui.icon(kindIcon(it))}</span>
      <span class="pv-main"><a href="${href(it.id)}" class="pv-title">${it.title}</a><span class="pv-meta">${kindLabel(it)} · ${U.formatMinutes(it.minutes || 60)}${opts.date && it.date ? html` · ${U.fmtDate(it.date)}` : ""}</span></span>
      <span class="pv-status">${statusBadge(it, opts)}</span></li>`;
  }
  /** The skill-course sessions beside DSA on a day (brief A3: weekdays 1, Saturday 2, Sunday 2). */
  function routineFor(date, plan) {
    const k = U.dayKey(date), wd = plan.settings.weeklyDay;
    const n = DSA.plan.pure.plannedOn(plan, date);
    const skill = k === "sat" || k === "sun" ? 2 : 1;
    const dsa = k === wd ? "about 2 hours of DSA: the weekly session (60–90 minutes), then retry and repair" : n ? `${U.plural(n, "DSA session")} (about ${U.formatMinutes(60 * n)}), ideally before the skill course` : "no DSA session at your pace: a rest day";
    return { day: U.DAY_NAMES[k], dsa, skill: U.plural(skill, "skill-course session") };
  }
  DSA.planView = { KIND, SUB, kindLabel, kindIcon, href, statusBadge, sessionRow, routineFor, STATUS_TEXT };

  // ================================================================ #/today
  function welcomeBack(missed, next) {
    const n = missed.length;
    const span = n === 1 ? U.fmtDate(missed[0], { long: true }) : `${U.fmtDate(missed[0])} to ${U.fmtDate(missed[n - 1])}`;
    return html`<section class="card card-accent today-back" data-testid="welcome-back" aria-labelledby="wb-h">
      <h2 id="wb-h" class="h-md">${ui.icon("coffee")}Welcome back</h2>
      <p>${n === 1 ? html`You missed the session planned for ${span}.` : html`You missed ${U.plural(n, "planned day")} (${span}).`} Nothing is lost: the plan moved every unfinished session forward${n === 1 ? ", and never missing twice keeps your streak" : ""}.</p>
      <div class="btn-row">
        <button type="button" class="btn btn-primary" data-act="wb-continue" data-testid="wb-continue">${ui.icon("arrow-right")}${next ? "Continue with the next session" : "Continue"}</button>
        <button type="button" class="btn btn-secondary" data-act="wb-rest" data-testid="wb-rest">${ui.icon("coffee")}Mark ${n === 1 ? "that day" : "those days"} as rest</button>
        <button type="button" class="btn btn-secondary" data-act="wb-catchup" data-testid="wb-catchup">${ui.icon("timer")}Start with a 15-minute catch-up review</button>
      </div></section>`;
  }

  function sessionCards(t, plan) {
    const items = t.items;
    const firstOpen = items.find(it => !it.done && it.status !== "rest");
    const card = it => {
      const primary = it === firstOpen;
      const action = it.done
        ? html`<a class="btn btn-ghost btn-sm" href="${href(it.id)}">${ui.icon("eye")}View</a>`
        : primary ? html`<button type="button" class="btn btn-primary" data-act="start" data-id="${it.id}" data-testid="start-session">${ui.icon("play")}${it.started ? "Continue session" : "Start session"}</button>`
        : html`<a class="btn btn-secondary btn-sm" href="${href(it.id)}">${ui.icon("arrow-right")}Open</a>`;
      return html`<li class="today-session${it.done ? " is-done" : ""}" data-testid="today-session" data-id="${it.id}" data-status="${it.status}">
        <span class="today-session-icon" aria-hidden="true">${ui.icon(DSA.planView.kindIcon(it))}</span>
        <div class="today-session-main"><p class="today-session-kind">${DSA.planView.kindLabel(it)} · ${U.formatMinutes(it.minutes)}</p>
          <h3 class="today-session-title"><a href="${href(it.id)}">${it.title}</a></h3>
          ${it.type === "module" && it.module ? html`<p class="muted small mb-0">${DSA.course.label(it.module)}</p>` : ""}</div>
        <div class="today-session-side">${DSA.planView.statusBadge(it, { short: true })}${action}</div></li>`;
    };
    let body;
    if (!items.length) {
      body = html`<div class="today-empty">${ui.empty({ icon: "coffee", level: 3, title: t.mode === "before-start" ? "Your course has not started yet" : "No session planned today", msg: t.mode === "before-start" ? `Week 1 starts on ${U.fmtDate(plan.start, { long: true })}. Nothing is locked: you can start early.` : "A rest day at your pace. Nothing is locked, so you can do the next session anyway.", actions: t.next ? html`<button type="button" class="btn btn-secondary" data-act="start" data-id="${t.next.id}" data-testid="start-next">${ui.icon("play")}Start ${t.next.title}</button>` : "" })}</div>`;
    } else body = html`<ul class="today-sessions list-plain" role="list" data-testid="today-sessions">${items.map(card)}</ul>`;
    const allDone = items.length && items.every(it => it.done || it.status === "rest");
    const more = allDone && t.next ? html`<div class="today-more card card-soft"><p class="mb-0"><b>All of today's sessions are done.</b> Nothing is locked: the next one is ${html`<a href="${href(t.next.id)}">${t.next.title}</a>`}, planned for ${U.fmtDate(t.next.date)}.</p><button type="button" class="btn btn-secondary btn-sm" data-act="start" data-id="${t.next.id}" data-testid="start-next">${ui.icon("play")}Do one more</button></div>` : "";
    const nextLine = !allDone && t.next && !items.some(it => it.id === t.next.id) ? html`<p class="muted small mt-2">Next module session: <a href="${href(t.next.id)}">${t.next.title}</a>, ${U.relDay(t.next.date, plan.today)} (${U.fmtDate(t.next.date)}).</p>` : "";
    const open = t.open.length ? html`<div class="today-open"><h3 class="h-sm">Still open this week</h3><ul class="list-plain pv-list" role="list">${t.open.map(it => DSA.planView.sessionRow(it, { date: true, testid: "open-session" }))}</ul></div>` : "";
    return html`${body}${more}${nextLine}${open}`;
  }

  function dueReviews(plan) {
    const today = plan.today;
    const cards = DSA.sched.due(today);
    const idea = DSA.sched.dueIdea(today);
    const code = DSA.sched.dueCode(today);
    const wk = plan.byWeek.get(plan.todayWeek);
    const rp = wk ? plan.items.find(it => it.type === "repair" && it.week === wk.n) : null;
    const rep = DSA.plan.repair(rp && rp.date >= today ? rp.date : today, rp ? rp.minutes : 60, rp ? rp.id : null);
    const ideaList = idea.slice(0, 5).map(r => { const p = DSA.course.problem(r.problem); return html`<li><a href="#/problem/${r.problem}/idea/${r.id}">${p ? DSA.course.label(r.problem) : r.problem}</a> <span class="muted small">· due ${U.relDay(r.due, today)}</span></li>`; });
    return html`<div class="today-due grid">
      <div class="card today-due-card" data-testid="due-cards"><p class="today-due-num">${U.fmtNum(cards.length)}</p><h3 class="h-sm">${cards.length === 1 ? "Flashcard due" : "Flashcards due"}</h3>
        <p class="muted small">Leitner boxes: due cards first in every review block.</p>
        <a class="btn btn-secondary btn-sm" href="#/review">${ui.icon("practice")}Review cards</a></div>
      <div class="card today-due-card" data-testid="due-idea"><p class="today-due-num">${U.fmtNum(idea.length)}</p><h3 class="h-sm">${idea.length === 1 ? "Idea retry due" : "Idea retries due"}</h3>
        ${idea.length ? html`<ul class="list-plain today-due-list" role="list">${ideaList}</ul>${idea.length > 5 ? html`<p class="muted small mb-0">and ${idea.length - 5} more, oldest first</p>` : ""}` : html`<p class="muted small">About 3 minutes each, from the statement alone.</p>`}</div>
      <div class="card today-due-card" data-testid="due-code"><p class="today-due-num">${U.fmtNum(code.length)}</p><h3 class="h-sm">${code.length === 1 ? "Code retry due" : "Code retries due"}</h3>
        <p class="muted small">${code.length ? html`${rp ? html`${U.fmtNum(rep.fit.length)} fit in ${rp.date === today ? "today's" : "this week's"} retry and repair` : `${rep.fit.length} fit in one session`}; <b data-testid="backlog-count">${U.fmtNum(rep.backlog.length)}</b> in the backlog, ordered by tier and age.` : "From a blank editor, 12–15 minutes each, in the Saturday session."}</p>
        ${rp ? html`<a class="btn btn-secondary btn-sm" href="${href(rp.id)}">${ui.icon("refresh")}Retry and repair</a>` : html`<a class="btn btn-secondary btn-sm" href="#/log">${ui.icon("log")}Due list</a>`}</div>
    </div>`;
  }

  function maintenancePlan(plan) {
    const cur = DSA.plan.pure.week(plan, plan.todayWeek);
    const nxt = DSA.plan.pure.week(plan, plan.todayWeek + 1);
    const list = w => (w && w.items.length ? html`<ul class="list-plain pv-list" role="list">${w.items.map(it => DSA.planView.sessionRow(it, { date: true }))}</ul>` : html`<p class="muted small">No sessions this week.</p>`);
    const s = plan.settings;
    return html`<section class="card today-maint" data-testid="maintenance-plan" aria-labelledby="mt-h">
      <h2 id="mt-h" class="h-md">${ui.icon("refresh")}Maintenance mode</h2>
      <p>Every module session is done. ${U.plural(s.maintenancePerWeek, "session")} a week keep your skills from fading: due retries and cards, a weekly mixed set or mock, and fresh extra-bank problems for your weakest patterns. Change the number in <a href="#/settings?section=study">Settings</a>.</p>
      <div class="grid-2 today-maint-weeks"><div><h3 class="h-sm">This week</h3>${list(cur)}</div><div><h3 class="h-sm">Next week</h3>${list(nxt)}</div></div></section>`;
  }

  function render(root, args, ctx) {
    const d = DSA.store.data;
    const plan = DSA.plan.build();
    const t = DSA.plan.pure.today(plan);
    const streak = DSA.metrics.pure.streak(d, DSA.C, plan.today, plan);
    const mins = DSA.metrics.pure.minutes(d, plan.today, 1);
    const missed = DSA.plan.pure.missedDays(plan);
    const day = (d.daily || {})[plan.today] || {};
    const showBack = missed.length > 0 && !day.back && !streak.activeToday && plan.mode !== "before-start";
    const mod = t.module;
    const phase = mod ? DSA.course.phase(mod.phase) : null;
    const routine = DSA.planView.routineFor(plan.today, plan);
    const lead = html`${U.fmtDate(plan.today, { long: true })}${phase ? html` · Phase ${phase.id} ${phase.title}` : ""}${mod ? html` · <a href="#/learn/${mod.id}">M${mod.num} ${mod.title}</a>` : plan.mode === "maintenance" ? " · Maintenance mode" : ""}`;
    const pace = plan.pace === "custom" ? "Custom" : (DSA.course.paces()[plan.pace] || {}).label || plan.pace;
    root.innerHTML = String(html`<div class="today" data-testid="today-page">
      ${ui.pageHead({ eyebrow: t.day >= 1 ? `Day ${t.day} · Week ${t.week}` : `Starts in ${U.plural(1 - t.day, "day")}`, title: "Today", lead })}
      ${showBack ? welcomeBack(missed, t.next) : ""}
      ${plan.interview.active ? ui.callout("interview", html`<p class="mb-0">Your interview is on <b>${U.fmtDate(plan.interview.date, { long: true })}</b>, ${U.relDay(plan.interview.date, plan.today)}. In interview mode half of the module slots are mocks, OA simulations, mixed sets and revision.</p>`, { title: "Interview mode", cls: "today-iv" }) : ""}
      ${t.quiet ? ui.callout("info", html`<p class="mb-0">This is a quiet week: the Light pace (${DSA.plan.shape(plan.settings, DSA.C, "light").moduleSlots} module sessions). Your weekly session and retry and repair stay.</p>`, { title: "Quiet week" }) : ""}
      ${plan.stalled ? ui.callout("warn", html`<p class="mb-0">Your custom pace has no module slots, so the course cannot move forward. Give at least one day a session in <a href="#/settings?section=pace">Settings</a>.</p>`, { title: "The plan is stuck" }) : ""}
      <section class="section today-block" aria-labelledby="ts-h"><div class="section-title"><h2 id="ts-h">Today's sessions</h2><span class="muted small">${pace} pace · <a href="#/plan">Plan</a></span></div>${sessionCards(t, plan)}</section>
      ${plan.mode === "maintenance" ? maintenancePlan(plan) : ""}
      <section class="section" aria-labelledby="dr-h"><div class="section-title"><h2 id="dr-h">Due reviews</h2></div>${dueReviews(plan)}</section>
      <section class="section" aria-labelledby="st-h"><h2 id="st-h" class="sr-only">Streak and minutes</h2><div class="stats">
        <div data-testid="streak">${ui.stat({ label: "Streak", icon: "flame", value: streak.days, unit: streak.days === 1 ? "day" : "days", sub: streak.atRisk ? "You missed yesterday: never miss twice" : `Never miss twice · best ${streak.best}` })}</div>
        <div data-testid="minutes-today">${ui.stat({ label: "Minutes today", icon: "clock", value: mins.today, unit: "min", sub: `${U.formatMinutes(mins.week)} this week` })}</div>
        <div>${ui.stat({ label: "Module sessions", icon: "check-circle", value: plan.done, unit: `of ${plan.total}`, sub: plan.finish ? `Finish around ${U.fmtDate(plan.finish, { noWeekday: true })}` : "" })}</div>
      </div></section>
      <section class="section today-note" aria-labelledby="nt-h"><h2 id="nt-h" class="h-md">End-of-day note</h2>
        ${ui.field({ id: "day-note", type: "textarea", rows: 2, label: "Two lines for tomorrow", hint: "What went well, and what to do first next time. It also appears in Notes.", value: day.note || "", attrs: { maxlength: 280, "data-testid": "day-note" } })}
        <p class="muted small mb-0" id="day-note-status" aria-live="polite"></p></section>
      <section class="section" aria-labelledby="rt-h"><div class="card card-soft today-routine" data-testid="routine"><h2 id="rt-h" class="h-sm">${ui.icon("calendar")}Side by side today</h2>
        <dl class="meta-list"><dt>${routine.day}: DSA</dt><dd>${routine.dsa}</dd><dt>Skill course</dt><dd>${routine.skill}</dd></dl>
        <p class="muted small mb-0">The routine from Welcome: one module session on weekday evenings, about two hours on ${U.DAY_NAMES[plan.settings.weeklyDay]}, one on Sunday. <a href="#/welcome">See the full table</a>.</p></div></section>
    </div>`);

    const save = U.debounce(text => {
      DSA.store.update(dd => { const t2 = plan.today; dd.daily[t2] = Object.assign({ minutes: 0, note: "" }, dd.daily[t2], { note: text }); }, { reason: "day-note" });
      const st = root.querySelector("#day-note-status"); if (st) st.textContent = "Saved.";
    }, 400);
    U.on(root, "input", "#day-note", e => save(e.target.value.slice(0, 280)), { signal: ctx.signal });
    U.on(root, "click", "[data-act]", (e, b) => {
      const act = b.dataset.act;
      if (act === "start") { DSA.plan.startSession(b.dataset.id); DSA.router.go(DSA.planView.href(b.dataset.id)); }
      else if (act === "wb-continue") { DSA.plan.acknowledge(); if (t.next) { DSA.plan.startSession(t.next.id); DSA.router.go(DSA.planView.href(t.next.id)); } else ctx.refresh(); }
      else if (act === "wb-rest") {
        DSA.plan.markRest(missed); ui.toast(`${U.plural(missed.length, "day")} marked as rest.`, "ok"); ctx.refresh();
        const f = root.querySelector('[data-testid="start-session"], #ts-h'); if (f) { if (!f.matches("button")) f.setAttribute("tabindex", "-1"); f.focus(); }
      }
      else if (act === "wb-catchup") { const id = "cu-" + plan.today.replace(/-/g, ""); DSA.plan.acknowledge(); DSA.plan.startSession(id); DSA.router.go(DSA.planView.href(id)); }
    }, { signal: ctx.signal });
    return () => save.flush();
  }

  DSA.router.register("today", render, { title: "Today", nav: "today" });
})();
