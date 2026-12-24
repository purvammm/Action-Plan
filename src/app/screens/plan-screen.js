/* plan-screen.js · #/plan (brief B2, B3, ARCHITECTURE §10): phases → modules → sessions with
 * status and projected dates, the milestones (checkpoints, the final OA, the mock count), the
 * projected finish date, a pace switcher that recalculates at once, a month calendar on wide
 * screens (done, partial, missed, rest, today) and an agenda list on phones. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const PV = () => DSA.planView;
  const PACES = [["light", "Light"], ["standard", "Standard"], ["intensive", "Intensive"], ["custom", "Custom"]];
  const STATUS_ICON = { done: "check", partial: "timer", missed: "x", rest: "coffee", today: "today", planned: "calendar", free: "minus", none: "minus" };
  const SHORT = { lesson: "Lesson", practice: "Practice", diagnostic: "Diagnostic", checkpoint: "Checkpoint", assessment: "Final OA", placement: "Placement", repair: "Repair", maintenance: "Fresh problems", catchup: "Catch-up" };
  const short = it => (it.kind === "lesson" && it.title ? it.title.replace(/^Lesson (\S+) .*$/, "L $1") : it.kind === "weekly" ? ({ mixed: "Mixed set", mock: "Mock", oa: "OA sim" })[it.sub] || "Weekly" : it.kind === "interview" ? ({ mixed: "Mixed set", mock: "Mock", oa: "OA sim", revision: "Revision" })[it.sub] || "Interview" : SHORT[it.kind] || it.kind);
  const paceLabel = id => (PACES.find(p => p[0] === id) || [id, id])[1];

  // ------------------------------------------------------------ the month calendar
  function monthGrid(plan, month, selected, act) {
    const first = month + "-01";
    const start = U.weekStart(first);
    const nextMonth = U.addDays(first, 32).slice(0, 7);
    const days = [];
    for (let d = start; days.length < 42; d = U.addDays(d, 1)) { days.push(d); if (days.length % 7 === 0 && U.addDays(d, 1).slice(0, 7) >= nextMonth) break; }
    const rows = [];
    for (let i = 0; i < days.length; i += 7) rows.push(days.slice(i, i + 7));
    const cell = d => {
      const inMonth = d.slice(0, 7) === month;
      const st = DSA.plan.pure.dayStatus(plan, d, act);
      const items = DSA.plan.pure.itemsOn(plan, d);
      const label = `${U.fmtDate(d)}: ${PV().STATUS_TEXT[st] || st}${items.length ? `, ${U.plural(items.length, "session")}` : ""}`;
      const sel = d === selected;
      return html`<td class="pc-cell${inMonth ? "" : " is-out"}">${inMonth ? html`<button type="button" class="pc-day st-${st}${sel ? " is-selected" : ""}" data-date="${d}" data-status="${st}" data-testid="cal-day" aria-pressed="${String(sel)}" tabindex="${sel ? 0 : -1}"${d === plan.today ? raw(' aria-current="date"') : ""}>
          <span class="sr-only">${label}</span><span class="pc-num" aria-hidden="true">${+d.slice(8)}</span><span class="pc-st" aria-hidden="true">${ui.icon(STATUS_ICON[st] || "minus")}</span>
          <span class="pc-items" aria-hidden="true">${items.slice(0, 3).map(it => html`<span class="pc-item k-${it.kind}${it.done ? " is-done" : ""}">${short(it)}</span>`)}${items.length > 3 ? html`<span class="pc-more">+${items.length - 3}</span>` : ""}</span></button>` : ""}</td>`;
    };
    return html`<table class="pc-grid" data-testid="plan-calendar-grid"><caption class="sr-only">${U.fmtMonth(first)}: the status and sessions of each day</caption>
      <thead><tr>${U.DAY_KEYS.map(k => html`<th scope="col"><span aria-hidden="true">${U.DAY_NAMES[k].slice(0, 3)}</span><span class="sr-only">${U.DAY_NAMES[k]}</span></th>`)}</tr></thead>
      <tbody>${rows.map(r => html`<tr>${r.map(cell)}</tr>`)}</tbody></table>`;
  }
  function dayDetails(plan, date, act) {
    const items = DSA.plan.pure.itemsOn(plan, date);
    const st = DSA.plan.pure.dayStatus(plan, date, act);
    return html`<h3 class="h-sm">${U.fmtDate(date, { long: true })} · ${PV().STATUS_TEXT[st] || st}</h3>${items.length ? html`<ul class="list-plain pv-list" role="list">${items.map(it => PV().sessionRow(it))}</ul>` : html`<p class="muted small mb-0">${st === "rest" || st === "free" ? "A rest day." : "No session on this day."}</p>`}`;
  }
  const legend = () => html`<ul class="pc-legend list-plain" role="list" aria-label="Legend">${["done", "partial", "missed", "rest", "today", "planned"].map(s => html`<li><span class="pc-swatch st-${s}" aria-hidden="true">${ui.icon(STATUS_ICON[s])}</span>${PV().STATUS_TEXT[s]}</li>`)}</ul>`;

  // ------------------------------------------------------------ the agenda (phones)
  function agenda(plan, from, days, act) {
    const out = [];
    for (let i = 0, d = from; i < days; i++, d = U.addDays(d, 1)) {
      const items = DSA.plan.pure.itemsOn(plan, d);
      if (!items.length) continue;
      const st = DSA.plan.pure.dayStatus(plan, d, act);
      out.push(html`<li class="pa-day${d === plan.today ? " is-today" : ""}" data-date="${d}"><h3 class="pa-date"><span>${U.fmtDate(d)}</span> ${d === plan.today ? ui.badge("Today", "accent") : st === "missed" ? ui.badge("Missed", "bad", { icon: "x" }) : st === "done" ? ui.badge("Done", "ok", { icon: "check" }) : ""}</h3><ul class="list-plain pv-list" role="list">${items.map(it => PV().sessionRow(it))}</ul></li>`);
    }
    return out.length ? html`<ol class="pa-list list-plain" role="list">${out}</ol>` : html`<p class="muted">No sessions in these days.</p>`;
  }

  // ------------------------------------------------------------ phases → modules → sessions
  function phasesView(plan) {
    const curMod = (DSA.plan.pure.next(plan) || {}).module;
    return ui.accordion(DSA.course.phases().map(ph => {
      const mods = DSA.course.modules().filter(m => m.phase === ph.id);
      const items = plan.queue.filter(q => q.phase === ph.id);
      const done = items.filter(q => q.done && q.type === "module").length, total = items.filter(q => q.type === "module").length;
      const last = items.filter(q => q.date).map(q => q.date).sort().pop();
      const body = mods.map(m => {
        const list = plan.queue.filter(q => q.module === m.id);
        const k = list.filter(q => q.done && q.type === "module").length, n = list.filter(q => q.type === "module").length;
        return html`<div class="pp-mod"><div class="pp-mod-head"><h3 class="h-sm"><a href="#/learn/${m.id}">M${m.num} ${m.title}</a></h3><span class="muted small">${k} of ${n} done</span></div>
          ${ui.progressBar(U.pct(k, n), { label: `M${m.num} progress`, size: "sm", valueText: `${k} of ${n} sessions done` })}
          <ul class="list-plain pv-list" role="list">${list.map(it => PV().sessionRow(it, { date: true }))}</ul></div>`;
      });
      return { id: "phase-" + ph.id, title: `Phase ${ph.id} · ${ph.title}`, sub: `${done} of ${total} done${last ? ` · ${done === total ? "done" : "until"} ${U.fmtDate(last, { noWeekday: true })}` : ""}`, open: mods.some(m => m.id === curMod), html: html`${body}` };
    }), { cls: "pp-phases" });
  }
  function weeksView(plan) {
    const rows = plan.frames.filter(f => f.slots.length).slice(0, (plan.finishWeek || plan.frames.length) + 4).map(f => {
      const w = DSA.plan.pure.week(plan, f.n);
      const wk = w.items.find(it => it.type === "weekly");
      const mods = w.items.filter(it => it.type === "module" || it.type === "placement").length;
      const ivs = w.items.filter(it => it.type === "interview").length;
      const flags = [f.quiet ? "quiet week" : null, f.interview ? "interview mode" : null, f.maintenance ? "maintenance" : null, f.toppedUp ? "topped up" : null, f.carry ? "carried over" : null].filter(Boolean).join(", ");
      return { n: f.n, dates: `${U.fmtShort(f.ws)} – ${U.fmtShort(f.we)}`, mods, ivs, wk: wk ? `${PV().SUB[wk.sub] || wk.sub}${wk.status === "done" ? " (done)" : wk.status === "missed" ? " (missed)" : ""}` : "none", flags };
    });
    return ui.table({ caption: "Weeks of the plan", compact: true, maxHeight: "420px", columns: [
      { key: "n", label: "Week", num: true, rowHeader: true }, { key: "dates", label: "Dates" }, { key: "mods", label: "Module sessions", num: true },
      { key: "ivs", label: "Interview sessions", num: true }, { key: "wk", label: "Weekly session" }, { key: "flags", label: "Notes" }], rows });
  }
  function milestones(plan) {
    // in date order (a stable sort, so milestones without a date keep their course order at the end)
    const ms = DSA.plan.pure.milestones(plan).map((c, i) => ({ c, i, d: c.item && c.item.date ? c.item.date : "~" }))
      .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i)).map(x => x.c);
    const rows = ms.map(c => {
      const it = c.item;
      const status = c.passed ? ui.badge("Passed", "ok", { icon: "check" }) : c.done ? ui.badge("Done, not passed yet", "warn", { icon: "alert" }) : it ? PV().statusBadge(it) : ui.badge("Planned", "neutral");
      return { name: html`<a href="${PV().href(c.id)}">${c.title}</a>`, phase: `Phase ${c.phase}`, status, date: it && it.date ? U.fmtDate(it.date) : "" };
    });
    const sec = plan.second;
    const logged = (DSA.store.data.mocks || []).length, oas = (DSA.store.data.oas || []).length;
    const maintStart = plan.finishWeek ? U.addDays(plan.week1, 7 * plan.finishWeek) : null;
    return html`${ui.table({ caption: "Checkpoint and assessment dates", compact: true, columns: [{ key: "name", label: "Milestone", rowHeader: true }, { key: "phase", label: "Phase" }, { key: "status", label: "Status" }, { key: "date", label: "Date" }], rows })}
      <ul class="list-plain pp-facts" role="list">
        <li data-testid="mock-count">${ui.icon("interview")}<span>Second half of the plan: <b>${U.plural(sec.mock, "mock")}</b> and <b>${U.plural(sec.oa, "OA simulation")}</b> as weekly sessions (the plan needs at least 6 and 4)${plan.shortfall.mock || plan.shortfall.oa ? html`; ${[plan.shortfall.mock ? U.plural(plan.shortfall.mock, "mock") : null, plan.shortfall.oa ? U.plural(plan.shortfall.oa, "OA simulation") : null].filter(Boolean).join(" and ")} move into the first weeks of maintenance mode` : ""}.</span></li>
        <li>${ui.icon("check-circle")}<span>Logged so far: ${U.plural(logged, "mock")} and ${U.plural(oas, "OA simulation")}.</span></li>
        ${maintStart ? html`<li>${ui.icon("refresh")}<span>Maintenance mode from ${U.fmtDate(maintStart, { long: true })}: ${U.plural(plan.settings.maintenancePerWeek, "session")} a week.</span></li>` : ""}
      </ul>`;
  }

  function render(root, args, ctx) {
    const plan = DSA.plan.build();
    const s = plan.settings;
    const act = DSA.plan.pure.activeDays(DSA.store.data);
    const previews = PACES.map(([id]) => [id, id === s.pace ? plan : DSA.plan.preview({ pace: id })]);
    const fin = p => (p.finish ? U.fmtDate(p.finish, { noWeekday: true }) : "never: no module slots");
    const wkNow = plan.todayWeek;
    const curQuiet = plan.byWeek.get(wkNow) && plan.byWeek.get(wkNow).quiet;
    const lead = plan.stalled ? "Your custom pace has no module slots, so the plan cannot finish. Give at least one day a session." : html`Projected finish: <b data-testid="plan-finish">${plan.finish ? U.fmtDate(plan.finish, { long: true }) : "–"}</b> at the ${paceLabel(s.pace)} pace, about ${U.plural(plan.weeks || 0, "week")} from the start. Done sessions keep their dates; everything else is laid out from today.`;
    let month = (ctx.params.month && /^\d{4}-\d{2}$/.test(ctx.params.month) ? ctx.params.month : plan.today.slice(0, 7));
    let selected = month === plan.today.slice(0, 7) ? plan.today : month + "-01";
    let agendaDays = 14;
    root.innerHTML = String(html`<div class="pp" data-testid="plan-page">
      ${ui.pageHead({ eyebrow: wkNow ? `Week ${wkNow}${plan.finishWeek ? ` of ${plan.finishWeek}` : ""}` : "Before the start", title: "Plan", lead })}
      <div class="stats pp-stats">
        ${ui.stat({ label: "Module sessions", icon: "check-circle", value: plan.done, unit: `of ${plan.total}`, sub: `${U.pct(plan.done, plan.total)}% done` })}
        ${ui.stat({ label: "Projected finish", icon: "calendar", value: plan.finish ? U.fmtShort(plan.finish) : "–", sub: plan.finish ? plan.finish.slice(0, 4) : "" })}
        ${ui.stat({ label: "This week", icon: "today", value: wkNow || "–", unit: wkNow ? "week" : "", sub: plan.mode === "maintenance" ? "Maintenance mode" : curQuiet ? "Quiet week (Light pace)" : plan.interview.active ? "Interview mode" : `${paceLabel(s.pace)} pace` })}
      </div>
      <section class="section card pp-pace" aria-labelledby="pace-h"><h2 id="pace-h" class="h-md">Pace</h2>
        ${ui.segmented({ name: "plan-pace", legend: "Pace", legendHidden: true, value: s.pace, options: previews.map(([id, p]) => ({ value: id, label: `${paceLabel(id)} · ${p.finish ? U.fmtDate(p.finish, { noWeekday: true }) : "no finish"}` })) })}
        <p class="small muted" id="pace-note" aria-live="polite">${paceLabel(s.pace)}: ${U.plural(plan.shape.perWeek, "session")} a week, ${plan.shape.moduleSlots} of them module sessions; the weekly session and retry and repair are on ${U.DAY_NAMES[s.weeklyDay]}. ${s.pace === "custom" ? html`<a href="#/settings?section=pace">Set the days in Settings</a>.` : ""}</p>
        <div class="btn-row"><button type="button" class="btn btn-secondary btn-sm" data-act="quiet" data-testid="quiet-toggle" aria-pressed="${String(!!curQuiet)}">${ui.icon("coffee")}${curQuiet ? "This week is quiet: undo" : "Make this week quiet"}</button><a class="btn btn-ghost btn-sm" href="#/settings?section=interview">${ui.icon("interview")}${plan.interview.date ? `Interview on ${U.fmtDate(plan.interview.date, { noWeekday: true })}` : "Set an interview date"}</a></div>
      </section>
      <section class="section" aria-labelledby="cal-h"><div class="section-title"><h2 id="cal-h"><span class="hide-mobile">Calendar</span><span class="only-mobile">Agenda</span></h2></div>
        <div class="pp-cal hide-mobile" data-testid="plan-calendar">
          <div class="pc-head"><button type="button" class="btn btn-ghost btn-sm" data-act="prev" data-testid="cal-prev" aria-label="Previous month">${ui.icon("chevron-left")}</button><p class="pc-month" id="pc-month" aria-live="polite">${U.fmtMonth(month + "-01")}</p><button type="button" class="btn btn-ghost btn-sm" data-act="next" data-testid="cal-next" aria-label="Next month">${ui.icon("chevron")}</button><button type="button" class="btn btn-ghost btn-sm" data-act="this">Today</button></div>
          <div id="pc-grid">${monthGrid(plan, month, selected, act)}</div>
          ${legend()}
          <div class="pc-details card card-soft" id="pc-details" data-testid="cal-details" aria-live="polite">${dayDetails(plan, selected, act)}</div>
        </div>
        <div class="pp-agenda only-mobile" data-testid="plan-agenda"><div id="pa-body">${agenda(plan, plan.today, agendaDays, act)}</div>
          <button type="button" class="btn btn-secondary btn-block" data-act="more" data-testid="agenda-more">${ui.icon("chevron-down")}Show two more weeks</button></div>
      </section>
      <section class="section" aria-labelledby="ms-h" data-testid="plan-milestones"><h2 id="ms-h">Milestones</h2>${milestones(plan)}</section>
      <section class="section" aria-labelledby="ph-h" data-testid="plan-phases"><h2 id="ph-h">Phases, modules and sessions</h2>${phasesView(plan)}</section>
      <section class="section" aria-labelledby="wk-h" data-testid="plan-weeks"><h2 id="wk-h">Weeks</h2><p class="muted small">Every week has a weekly session and a retry-and-repair session on ${U.DAY_NAMES[s.weeklyDay]}.</p>${weeksView(plan)}</section>
    </div>`);

    const grid = () => root.querySelector("#pc-grid");
    function drawMonth(focusDate) {
      grid().innerHTML = String(monthGrid(plan, month, selected, act));
      root.querySelector("#pc-month").textContent = U.fmtMonth(month + "-01");
      if (focusDate) { const b = grid().querySelector(`[data-date="${focusDate}"]`); if (b) b.focus(); }
    }
    function select(date, focus) {
      selected = date;
      if (date.slice(0, 7) !== month) month = date.slice(0, 7);
      drawMonth(focus ? date : null);
      root.querySelector("#pc-details").innerHTML = String(dayDetails(plan, date, act));
      ui.enhance(root.querySelector("#pc-details"));
    }
    U.on(root, "click", ".pc-day", (e, b) => select(b.dataset.date, true), { signal: ctx.signal });
    U.on(root, "keydown", ".pc-day", (e, b) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (step == null && e.key !== "Home" && e.key !== "End") return;
      e.preventDefault();
      let d = b.dataset.date;
      if (e.key === "Home") d = U.weekStart(d); else if (e.key === "End") d = U.addDays(U.weekStart(d), 6); else d = U.addDays(d, step);
      select(d, true);
    }, { signal: ctx.signal });
    U.on(root, "change", 'input[name="plan-pace"]', (e, r) => {
      const v = r.value;
      DSA.store.set("settings.pace", v);
      const p = DSA.plan.build();
      ui.announce(`Recalculated at the ${paceLabel(v)} pace: finish ${p.finish ? U.fmtDate(p.finish, { long: true }) : "not reachable"}.`);
      ui.toast(`${paceLabel(v)} pace: projected finish ${p.finish ? U.fmtDate(p.finish) : "not reachable"}.`, "ok", { timeout: 4000 });
      ctx.refresh();
      const again = root.querySelector(`input[name="plan-pace"][value="${v}"]`); if (again) again.focus();
    }, { signal: ctx.signal });
    U.on(root, "click", "[data-act]", (e, b) => {
      const a = b.dataset.act;
      if (a === "prev" || a === "next") { const d = U.addDays(month + "-15", a === "prev" ? -30 : 30); month = d.slice(0, 7); selected = month + "-01"; drawMonth(); root.querySelector("#pc-details").innerHTML = String(dayDetails(plan, selected, act)); }
      else if (a === "this") select(plan.today, true);
      else if (a === "more") { agendaDays += 14; root.querySelector("#pa-body").innerHTML = String(agenda(plan, plan.today, agendaDays, act)); ui.enhance(root.querySelector("#pa-body")); }
      else if (a === "quiet") {
        const ws = U.weekStart(plan.today);
        DSA.store.update(d => { const q = new Set(d.settings.quietWeeks || []); if (q.has(ws)) q.delete(ws); else q.add(ws); d.settings.quietWeeks = Array.from(q).sort(); }, { reason: "settings.quietWeeks" });
        ui.toast(curQuiet ? "This week is back at your pace." : "This week is quiet: the Light pace.", "ok", { timeout: 4000 });
        ctx.refresh();
        const again = root.querySelector('[data-act="quiet"]'); if (again) again.focus();
      }
    }, { signal: ctx.signal });
  }

  DSA.router.register("plan", render, { title: "Plan", nav: "plan" });
})();
