/* settings.js · #/settings, #/settings/sources ("Versions & sources") and #/settings/import
 * (the 90-day guide importer), plus three small APIs other screens can reuse:
 *   DSA.backup    exportNow(), restoreFlow(file, { mergeAllowed }), resetFlow(), undo()
 *   DSA.calendar  ics(events, { time, name }) → text; available() → bool; download({ time })
 *   DSA.importers.dsa90  read(obj) → plan with a summary; apply(plan) → counts
 * Controls save as they change (no Save button); the shell re-applies theme, text size,
 * motion and revision mode on every store change. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;

  // ================================================================ DSA.backup
  function summaryTable(sum) {
    const rows = Object.entries(DSA.store.SUMMARY_LABELS)
      .filter(([k]) => sum.counts[k] != null)
      .map(([k, label]) => [label, k === "minutes" ? U.formatMinutes(sum.counts[k]) : U.fmtNum(sum.counts[k])]);
    return ui.table({ caption: "What the file contains", compact: true, columns: [{ key: 0, label: "Item", rowHeader: true }, { key: 1, label: "Count", num: true }], rows });
  }
  async function undoNow() {
    const label = DSA.store.undoLabel;
    if (await DSA.store.undo()) ui.toast(label === "reset" ? "The reset was undone." : "Undone. Your previous progress is back.", "ok");
    else ui.toast("There is nothing to undo.", "info");
  }
  /** Reads a backup file, shows its summary, then replaces or merges. Resolves true when imported. */
  async function restoreFlow(file, opts = {}) {
    let text;
    try { text = await U.readFile(file); } catch (e) { ui.toast("The file could not be read.", "bad"); return false; }
    const parsed = U.parseJSON(text);
    const v = parsed.ok ? DSA.store.validateImport(parsed.value) : { ok: false, errors: ["This file is not valid JSON, so it is not a course backup."], warnings: [] };
    if (!v.ok) {
      const h = ui.dialog({
        title: "This file cannot be imported", size: "sm",
        body: html`<p class="muted">${file.name}</p><ul>${v.errors.map(e => html`<li>${e}</li>`)}</ul>`,
        actions: v.dsa90 ? [{ label: "Close", value: "close", tone: "secondary" }, { label: "Open the 90-day importer", value: "dsa90", tone: "primary" }] : [{ label: "Close", value: "close", tone: "primary" }]
      });
      if ((await h.closed) === "dsa90") DSA.router.go("#/settings/import");
      return false;
    }
    const sm = v.summary;
    const merge = opts.mergeAllowed !== false;
    const actions = [{ label: "Cancel", value: "cancel", tone: "ghost" }];
    if (merge) actions.push({ label: "Merge", value: "merge", tone: "secondary" });
    actions.push({ label: "Replace", value: "replace", tone: "primary" });
    const h = ui.dialog({
      title: "Import this backup?", actions,
      body: html`<p class="muted">${file.name}${sm.exported ? html` · exported ${U.fmtDateTime(sm.exported)}` : ""}</p>
        <dl class="meta-list"><dt>Name</dt><dd>${sm.name}</dd><dt>Start date</dt><dd>${U.fmtDate(sm.startDate)}</dd><dt>Last change</dt><dd>${sm.updatedAt ? U.fmtDateTime(sm.updatedAt) : "unknown"}</dd></dl>
        ${summaryTable(sm)}
        ${v.warnings.length ? ui.callout("warn", html`<ul class="mb-0">${v.warnings.map(w => html`<li>${w}</li>`)}</ul>`, { title: "Note" }) : ""}
        <p class="muted small mb-0">${merge ? "Replace swaps everything in this browser for the file. Merge keeps what is here, adds what the file has, and keeps your current settings." : "Importing replaces what is in this browser."} You can undo it once.</p>`
    });
    const choice = await h.closed;
    if (choice !== "merge" && choice !== "replace") return false;
    try {
      await DSA.store.importJSON(v, choice);
      ui.toast(choice === "merge" ? "Backup merged." : "Backup imported.", "ok", { action: { label: "Undo", onClick: undoNow } });
      return true;
    } catch (e) {
      ui.toast("The import failed: " + e.message, "bad");
      return false;
    }
  }
  /** The guarded reset: type RESET, optional backup first, undo offered afterwards. */
  function resetFlow() {
    const h = ui.dialog({
      title: "Reset all progress?", size: "sm", initialFocus: "#reset-confirm",
      body: html`<p>This erases your progress, notes, settings and code drafts in this browser. You can undo it once, until you close this tab.</p>
        <div class="stack-sm">${ui.check({ id: "reset-backup", label: "Download a backup first", checked: true })}
        ${ui.field({ id: "reset-confirm", label: raw("Type <b>RESET</b> to confirm"), attrs: { autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "data-testid": "reset-confirm" } })}</div>`,
      actions: [
        { label: "Cancel", value: false, tone: "secondary" },
        {
          label: "Reset everything", value: true, tone: "danger",
          onClick: async hh => {
            const input = hh.el.querySelector("#reset-confirm");
            if (input.value.trim() !== "RESET") { ui.fieldError(input, "Type RESET in capital letters to confirm."); input.focus(); return false; }
            if (hh.el.querySelector("#reset-backup").checked) {
              try { await DSA.store.exportFile(); } catch (e) { ui.fieldError(input, "The backup could not be saved: " + e.message); return false; }
            }
            await DSA.store.reset();
            return true;
          }
        }
      ]
    });
    return h.closed.then(v => {
      if (v !== true) return false;
      ui.toast("All progress was reset.", "warn", { action: { label: "Undo", onClick: undoNow }, timeout: 20000 });
      DSA.router.go("#/welcome");
      return true;
    });
  }
  DSA.backup = { exportNow: () => DSA.shell.exportNow(), restoreFlow, resetFlow, undo: undoNow, summaryTable };

  // ================================================================ DSA.calendar (.ics)
  const icsText = s => String(s == null ? "" : s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  function fold(line) {
    const enc = new TextEncoder();
    const parts = [];
    let cur = "", bytes = 0, limit = 75;
    for (const ch of line) {
      const b = enc.encode(ch).length;
      if (bytes + b > limit) { parts.push(cur); cur = ""; bytes = 0; limit = 74; }
      cur += ch; bytes += b;
    }
    parts.push(cur);
    return parts.join("\r\n ");
  }
  /**
   * ics([{ id, date: "YYYY-MM-DD", title, minutes, description }], { time: "19:00", name }) → iCalendar
   * text. With time, sessions on the same day follow each other (10-minute gaps); without it they
   * are all-day events. Times are floating local times.
   */
  function ics(events, opts = {}) {
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DSA Mastery in Java//Course plan//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:" + icsText(opts.name || "DSA Mastery in Java")];
    const used = {};
    const tm = /^(\d{1,2}):(\d{2})$/.exec(opts.time || "");
    for (const ev of events || []) {
      if (!ev || !U.isISODate(ev.date)) continue;
      const ymd = ev.date.replace(/-/g, "");
      lines.push("BEGIN:VEVENT", "UID:" + icsText(`${ev.id || "session"}-${ymd}@dsa-mastery.local`), "DTSTAMP:" + stamp);
      if (tm) {
        const minutes = U.clamp(+ev.minutes || 60, 5, 240);
        const start = +tm[1] * 60 + +tm[2] + (used[ev.date] || 0);
        used[ev.date] = (used[ev.date] || 0) + minutes + 10;
        const at = m => { const day = U.addDays(ev.date, Math.floor(m / 1440)).replace(/-/g, ""); const r = m % 1440; return `${day}T${U.pad2(Math.floor(r / 60))}${U.pad2(r % 60)}00`; };
        lines.push("DTSTART:" + at(start), "DTEND:" + at(start + minutes));
      } else {
        lines.push("DTSTART;VALUE=DATE:" + ymd, "DTEND;VALUE=DATE:" + U.addDays(ev.date, 1).replace(/-/g, ""));
      }
      lines.push("SUMMARY:" + icsText(ev.title || ev.id || "Study session"));
      if (ev.description) lines.push("DESCRIPTION:" + icsText(ev.description));
      lines.push("END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    return lines.map(fold).join("\r\n") + "\r\n";
  }
  const calAvailable = () => !!(DSA.plan && typeof DSA.plan.projected === "function");
  function calDownload(opts = {}) {
    if (!calAvailable()) return false;
    const today = U.todayISO();
    const events = (DSA.plan.projected() || []).filter(e => e && !e.done && U.isISODate(e.date) && e.date >= today);
    U.download(`dsa-mastery-plan-${today}.ics`, ics(events, opts), "text/calendar;charset=utf-8");
    return events.length;
  }
  DSA.calendar = { ics, available: calAvailable, download: calDownload };

  // ================================================================ #/settings
  const DAY_SHORT = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };
  const SECTIONS = [
    ["profile", "Profile"], ["pace", "Pace and schedule"], ["interview", "Interview date"], ["display", "Display"],
    ["study", "Study tools"], ["backup", "Backup and restore"], ["exports", "Notes, calendar and print"], ["reset", "Reset"], ["more", "More"]
  ];

  function paceExplain(s) {
    const shape = DSA.course.weekShape(s);
    const p = DSA.course.paces()[s.pace];
    const name = s.pace === "custom" ? "Custom" : p ? p.label : s.pace;
    return `${name}: ${U.plural(shape.perWeek, "session")} a week, of which ${shape.moduleSlots} work through the modules; the weekly session and retry-and-repair take ${U.DAY_NAMES[shape.weeklyDay]}.`;
  }
  function estimateText(d) {
    const est = DSA.course.estimate(d.settings, d.profile.startDate);
    if (!est.moduleSlots) return "With no module slots in the week, the plan cannot finish. Give at least one day a session besides the weekly day.";
    return `About ${est.weeks} weeks at this pace${est.finish ? `; with your start date, quiet weeks and interview mode the last module session falls around ${U.fmtDate(est.finish)}` : ""}.`;
  }
  function customGrid(s) {
    const wdCount = +s.custom[s.weeklyDay] || 0;
    return html`<fieldset class="custom-grid"><legend class="label">Sessions on each day</legend><p class="hint" id="custom-hint">0 makes it a rest day. The weekly day needs 2: the weekly session and retry-and-repair.</p>
      <div class="custom-days">${U.DAY_KEYS.map(k => html`<div class="custom-day"><label class="label small" for="cd-${k}">${DAY_SHORT[k]}</label><div class="select-wrap"><select class="select" id="cd-${k}" data-set="settings.custom.${k}" data-type="number" aria-describedby="custom-hint">${[0, 1, 2, 3, 4].map(n => html`<option value="${n}"${+s.custom[k] === n ? raw(" selected") : ""}>${n === 0 ? "Rest" : n}</option>`)}</select>${ui.icon("chevron")}</div></div>`)}</div>
      ${wdCount < 2 ? html`<p class="field-error">${ui.icon("alert")}<span>${U.DAY_NAMES[s.weeklyDay]} is your weekly day but has ${wdCount === 0 ? "no sessions" : "one session"}. Give it 2 so the weekly session and retry-and-repair fit.</span></p>` : ""}</fieldset>`;
  }
  function quietList(s) {
    if (!s.quietWeeks.length) return html`<p class="muted small mb-0">No quiet weeks yet.</p>`;
    return html`<ul class="chips list-plain" role="list">${s.quietWeeks.map(w => html`<li>${ui.chip(`Week of ${U.fmtDate(w)}`, { removable: w })}</li>`)}</ul>`;
  }
  function backupStatus() {
    const S = DSA.store, d = S.data;
    const kb = Math.max(1, Math.round(S.bytes() / 1024));
    const state = S.ok ? html`${ui.badge("Saved", "ok", { icon: "check" })} in this browser · ${kb} KB` : S.blocked ? html`${ui.badge("Not saved", "warn", { icon: "alert" })} storage is blocked: export before closing` : S.quotaFull ? html`${ui.badge("Storage full", "bad", { icon: "alert" })} export a backup now` : html`${ui.badge("Paused", "warn", { icon: "pause" })} see the notice at the top`;
    return html`<dl class="meta-list" data-testid="backup-status"><dt>Progress</dt><dd>${state}</dd>
      <dt>Code drafts</dt><dd>${DSA.drafts.persistent ? "Saved in this browser (IndexedDB)" : "Kept in this tab only: this browser blocks IndexedDB for this file"}</dd>
      <dt>Last change</dt><dd>${d.updatedAt ? U.fmtDateTime(d.updatedAt) : "none yet"}</dd></dl>`;
  }

  function settingsView(d) {
    const s = d.settings, p = d.profile;
    const dev = !!(DSA.C && DSA.C.meta && DSA.C.meta.dev);
    const cal = calAvailable();
    const section = (id, title, body, lead) => html`<section class="card settings-card" id="${id}" aria-labelledby="${id}-h"><h2 id="${id}-h">${title}</h2>${lead ? html`<p class="muted">${lead}</p>` : ""}${body}</section>`;
    return html`${ui.pageHead({ title: "Settings", lead: "Changes are saved as you make them, in this browser only. Export a backup to move to another device." })}
      <nav class="jump only-mobile-tablet" aria-label="Settings sections"><ul class="chips list-plain" role="list">${SECTIONS.map(([id, label]) => html`<li><a class="chip" href="#${id}">${label}</a></li>`)}</ul></nav>
      <div class="settings">
      ${section("profile", "Profile", html`<div class="field-row">
          ${ui.field({ id: "set-name", label: "Name", value: p.name, attrs: { "data-set": "profile.name", maxlength: 60, autocomplete: "given-name" } })}
          ${ui.field({ id: "set-start", type: "date", label: "Start date", value: p.startDate, hint: "Calendar weeks run Monday to Sunday from the week of this date.", attrs: { "data-set": "profile.startDate", "data-type": "date" } })}
        </div>`)}

      ${section("pace", "Pace and schedule", html`
        ${ui.segmented({ name: "settings.pace", legend: "Pace", value: s.pace, options: [{ value: "light", label: "Light" }, { value: "standard", label: "Standard" }, { value: "intensive", label: "Intensive" }, { value: "custom", label: "Custom" }] })}
        <p class="pace-explain" id="pace-explain">${paceExplain(s)}</p>
        <div id="custom-wrap"${s.pace === "custom" ? "" : raw(" hidden")}>${customGrid(s)}</div>
        <div class="field-row mt-3">
          ${ui.field({ id: "set-weekly", type: "select", label: "Weekly day", value: s.weeklyDay, hint: "The weekly session and the retry-and-repair session happen on this day.", options: U.DAY_KEYS.map(k => ({ value: k, label: U.DAY_NAMES[k] })), attrs: { "data-set": "settings.weeklyDay" } })}
        </div>
        <p class="estimate" id="pace-estimate" aria-live="polite">${ui.icon("calendar")}<span>${estimateText(d)}</span></p>
        <div class="quiet mt-4">
          <h3 class="h-sm">Quiet weeks</h3>
          <p class="hint" id="quiet-hint">A quiet week uses the Light pace, for travel, release weeks or exams. Choose any day in that week.</p>
          <div class="quiet-add"><div class="field grow"><label class="label sr-only" for="quiet-date">Day in a quiet week</label><input class="input" type="date" id="quiet-date" aria-describedby="quiet-hint"></div><button type="button" class="btn btn-secondary" data-act="quiet-add">${ui.icon("plus")}Add quiet week</button></div>
          <div id="quiet-list" class="mt-2">${quietList(s)}</div>
        </div>`)}

      ${section("interview", "Interview date", html`<div class="field-row">
          ${ui.field({ id: "set-iv", type: "date", label: "Interview date", optional: true, value: s.interviewDate || "", attrs: { "data-set": "settings.interviewDate", "data-type": "date-or-null" } })}
          ${ui.field({ id: "set-ivw", type: "select", label: "Interview-mode weeks", value: String(s.interviewWeeks), options: [3, 4, 5, 6].map(n => ({ value: String(n), label: `${n} weeks` })), attrs: { "data-set": "settings.interviewWeeks", "data-type": "number" } })}
        </div>
        <p class="hint" id="iv-hint">${s.interviewDate ? `From ${U.fmtDate(U.addDays(U.weekStart(s.interviewDate), -7 * (s.interviewWeeks - 1)))}, module sessions are halved and the free slots go to mocks, OA simulations, mixed sets and revision.` : "With a date, the last weeks before it halve the module sessions and fill the rest with mocks, OA simulations, mixed sets and revision."}</p>
        <button type="button" class="btn btn-ghost btn-sm" data-act="iv-clear"${s.interviewDate ? "" : raw(" hidden")}>${ui.icon("x")}Clear the date</button>`)}

      ${section("display", "Display", html`<div class="stack-lg">
          ${ui.segmented({ name: "settings.theme", legend: "Theme", value: s.theme, options: [{ value: "light", label: "Light", icon: "sun" }, { value: "dark", label: "Dark", icon: "moon" }, { value: "system", label: "System" }], hint: "System follows your device's light or dark setting." })}
          ${ui.segmented({ name: "settings.textSize", legend: "Text size", value: s.textSize, options: [{ value: "s", label: "Small" }, { value: "m", label: "Medium" }, { value: "l", label: "Large" }] })}
          ${ui.segmented({ name: "settings.motion", legend: "Motion", value: s.motion, options: [{ value: "system", label: "System" }, { value: "reduce", label: "Reduce" }, { value: "full", label: "Full" }], hint: "Reduce turns off animations and smooth scrolling; System follows your device." })}
          ${ui.toggle({ id: "set-rev", label: "Revision mode", checked: s.revision, hint: html`Shows only the essentials (cues, invariants, templates, cards) and hides the long explanations. The ${ui.icon("bolt", { cls: "icon-sm" })} button in the top bar does the same.` })}
        </div>`)}

      ${section("study", "Study tools", html`<div class="stack-lg">
          ${ui.segmented({ name: "settings.timerMinutes", legend: "Focus timer", value: String(s.timerMinutes), options: [{ value: "25", label: "25 minutes" }, { value: "50", label: "50 minutes" }], hint: "Each focus block is followed by a 5-minute break." })}
          <div class="field-row">${ui.field({ id: "set-maint", type: "select", label: "Maintenance sessions a week", value: String(s.maintenancePerWeek), hint: "After the last module session: due retries and cards, a weekly mixed set or mock, and fresh problems for your weakest patterns.", options: [1, 2, 3, 4, 5, 6, 7].map(n => ({ value: String(n), label: String(n) })), attrs: { "data-set": "settings.maintenancePerWeek", "data-type": "number" } })}</div>
        </div>`)}

      ${section("backup", "Backup and restore", html`<div id="backup-status">${backupStatus()}</div>
        <div class="btn-row mt-3">
          <button type="button" class="btn btn-primary" data-act="export" data-testid="export-backup">${ui.icon("download")}Export backup</button>
          <input type="file" id="import-file" class="file-input" accept=".json,application/json" data-testid="import-file"><label class="btn btn-secondary" for="import-file">${ui.icon("upload")}Import a backup…</label>
          <button type="button" class="btn btn-ghost" data-act="undo" id="undo-btn"${DSA.store.undoAvailable ? "" : raw(" hidden")}>${ui.icon("reset")}Undo the last ${DSA.store.undoLabel === "reset" ? "reset" : "import"}</button>
          ${DSA.store.hasRaw ? html`<button type="button" class="btn btn-ghost" data-act="raw">${ui.icon("download")}Download the unreadable data</button>` : ""}
        </div>
        <p class="hint mt-2">The backup is one .json file with your progress and code drafts. Import it on your phone or another browser to continue there.</p>`)}

      ${section("exports", "Notes, calendar and print", html`<div class="stack">
          <div class="split"><div class="grow"><h3 class="h-sm">Notes</h3><p class="hint">Every note in one Markdown file, grouped by lesson and problem.</p></div><button type="button" class="btn btn-secondary" data-act="notes-md">${ui.icon("notes")}Export notes (.md)</button></div>
          <hr class="divider">
          <div class="split"><div class="grow"><h3 class="h-sm">Calendar</h3><p class="hint" id="ics-note">${cal ? "Your projected sessions as calendar events (.ics) for Outlook, Google Calendar or the iPhone Calendar app. Re-export after changing the pace." : "Available once the plan is built: the calendar file lists the projected sessions from the plan."}</p></div>
            <div class="cluster"><div class="field"><label class="label small" for="ics-time">Sessions start at</label><input class="input input-sm" type="time" id="ics-time" value="19:30"${cal ? "" : raw(" disabled")}></div><button type="button" class="btn btn-secondary" data-act="ics" aria-describedby="ics-note"${cal ? "" : raw(" disabled")}>${ui.icon("calendar")}Download calendar (.ics)</button></div></div>
          <hr class="divider">
          <div class="split"><div class="grow"><h3 class="h-sm">Print</h3><p class="hint">Prints the current page without navigation and with collapsed sections opened.</p></div><button type="button" class="btn btn-secondary" data-act="print">${ui.icon("print")}Print</button></div>
        </div>`)}

      ${section("reset", "Reset", html`<div class="split"><p class="grow mb-0">Erase all progress, notes, settings and drafts in this browser. You are asked to type RESET, can download a backup first, and can undo it once.</p><button type="button" class="btn btn-danger" data-act="reset" data-testid="reset">${ui.icon("trash")}Reset all progress</button></div>`)}

      ${section("more", "More", html`<ul class="list-plain list-rows" role="list">
          <li>${ui.icon("info")}<a href="#/settings/sources">Versions &amp; sources</a><span class="muted small">Build date, Java version, sources and when they were checked</span></li>
          <li>${ui.icon("upload")}<a href="#/settings/import">Import from the 90-day guide</a><span class="muted small">Bring your attempt log, retries, notes and mock scores</span></li>
          <li>${ui.icon("user")}<a href="#/welcome">Change your setup</a><span class="muted small">The first-run page: pace, interview date, placement checks</span></li>
          ${dev ? html`<li>${ui.icon("grid")}<a href="#/dev/ui">Component gallery</a><span class="muted small">Development builds only</span></li>` : ""}
        </ul>`)}
      </div>`;
  }

  function settingsScreen(root, args, ctx) {
    root.innerHTML = String(settingsView(DSA.store.data));
    DSA.shell.setToc(SECTIONS.map(([id, label]) => ({ id, label })));
    const sig = { signal: ctx.signal };
    const $r = s => root.querySelector(s);

    function convert(el, value) {
      const t = el.getAttribute("data-type");
      if (t === "number") return Number(value);
      if (t === "date") return U.isISODate(value) ? value : undefined;
      if (t === "date-or-null") return value ? (U.isISODate(value) ? value : undefined) : null;
      return value;
    }
    function refresh(path) {
      const d = DSA.store.data, s = d.settings;
      if (/^settings\.(pace|custom|weeklyDay)/.test(path)) {
        $r("#pace-explain").textContent = paceExplain(s);
        $r("#custom-wrap").hidden = s.pace !== "custom";
        if (!/^settings\.custom/.test(path) || !$r("#custom-wrap").contains(document.activeElement)) $r("#custom-wrap").innerHTML = String(customGrid(s));
        else {
          const warn = $r("#custom-wrap .custom-grid > .field-error");
          const fresh = U.frag(customGrid(s)).querySelector(":scope > .field-error");
          if (warn) warn.remove();
          if (fresh) $r("#custom-wrap .custom-grid").appendChild(fresh);
        }
      }
      $r("#pace-estimate span").textContent = estimateText(d);
      if (/^settings\.interview/.test(path)) {
        $r("#iv-hint").textContent = s.interviewDate ? `From ${U.fmtDate(U.addDays(U.weekStart(s.interviewDate), -7 * (s.interviewWeeks - 1)))}, module sessions are halved and the free slots go to mocks, OA simulations, mixed sets and revision.` : "With a date, the last weeks before it halve the module sessions and fill the rest with mocks, OA simulations, mixed sets and revision.";
        $r('[data-act="iv-clear"]').hidden = !s.interviewDate;
      }
      $r("#quiet-list").innerHTML = String(quietList(s));
      refreshBackup();
    }
    function refreshBackup() {
      $r("#backup-status").innerHTML = String(backupStatus());
      const u = $r("#undo-btn");
      u.hidden = !DSA.store.undoAvailable;
      u.lastChild.textContent = `Undo the last ${DSA.store.undoLabel === "reset" ? "reset" : "import"}`;
    }
    function save(path, value, el) {
      if (value === undefined) { if (el) ui.fieldError(el, "Enter a valid date."); return; }
      if (el) ui.fieldError(el, null);
      if (path === "settings.pace" && value === "custom" && DSA.store.data.settings.pace !== "custom") {
        // start the custom grid from the pace in use
        DSA.store.update(d => { d.settings.custom = DSA.course.paceDays(d.settings); d.settings.pace = "custom"; }, { reason: path });
      } else DSA.store.set(path, value);
      ui.announce("Saved");
      refresh(path);
    }

    U.on(root, "change", "input[type=radio][name^='settings.'], input[type=radio][name^='profile.']", (e, el) => {
      const v = el.name === "settings.timerMinutes" ? Number(el.value) : el.value;
      save(el.name, v);
    }, sig);
    U.on(root, "change", "select[data-set], input[type=date][data-set]", (e, el) => save(el.dataset.set, convert(el, el.value), el), sig);
    U.on(root, "input", "input[type=text][data-set]", (e, el) => {
      const v = el.value.trim();
      if (el.dataset.set === "profile.name" && !v) { ui.fieldError(el, "Enter a name."); return; }
      ui.fieldError(el, null);
      DSA.store.set(el.dataset.set, v);
    }, sig);
    U.on(root, "change", "#set-rev", (e, el) => save("settings.revision", el.checked), sig);

    U.on(root, "click", "[data-act]", async (e, b) => {
      const act = b.dataset.act;
      if (act === "export") { await DSA.shell.exportNow(); refreshBackup(); }
      else if (act === "undo") { await undoNow(); }
      else if (act === "raw") DSA.store.downloadRaw();
      else if (act === "reset") resetFlow();
      else if (act === "print") window.print();
      else if (act === "notes-md") { const n = DSA.notes.download(); ui.toast(n ? `Exported ${U.plural(n, "note")}.` : "There are no notes to export yet.", n ? "ok" : "info"); }
      else if (act === "ics") {
        const n = calDownload({ time: $r("#ics-time").value || "19:30" });
        ui.toast(n === false ? "The plan is not available yet." : n ? `Calendar with ${U.plural(n, "session")} downloaded.` : "No upcoming sessions to export.", n ? "ok" : "info");
      }
      else if (act === "iv-clear") { $r("#set-iv").value = ""; save("settings.interviewDate", null); $r("#set-iv").focus(); }
      else if (act === "quiet-add") {
        const inp = $r("#quiet-date");
        if (!U.isISODate(inp.value)) { inp.setAttribute("aria-invalid", "true"); ui.toast("Choose a day in the week first.", "warn"); inp.focus(); return; }
        inp.removeAttribute("aria-invalid");
        const monday = U.weekStart(inp.value);
        const list = DSA.store.data.settings.quietWeeks;
        if (list.includes(monday)) { ui.toast(`The week of ${U.fmtDate(monday)} is already quiet.`, "info"); return; }
        save("settings.quietWeeks", U.uniq([...list, monday]).sort());
        inp.value = "";
        ui.announce(`Quiet week added: week of ${U.fmtDate(monday)}`);
      }
    }, sig);
    U.on(root, "click", "[data-remove]", (e, b) => {
      const w = b.dataset.remove;
      save("settings.quietWeeks", DSA.store.data.settings.quietWeeks.filter(x => x !== w));
      ui.announce(`Quiet week removed: week of ${U.fmtDate(w)}`);
      const add = $r("#quiet-date"); if (add) add.focus();
    }, sig);
    U.on(root, "change", "#import-file", async (e, input) => {
      const f = input.files && input.files[0];
      input.value = "";
      if (f) { await restoreFlow(f, { mergeAllowed: true }); }
    }, sig);

    DSA.drafts.ready().then(() => { if (!ctx.signal.aborted) refreshBackup(); }, () => {});
    // the top bar and the More sheet can change these while the page is open
    const offSync = DSA.store.on("change", info => {
      if (!root.isConnected || !info) return;
      const s = DSA.store.data.settings;
      if (info.reason === "settings.theme") { const r = root.querySelector(`input[name="settings.theme"][value="${s.theme}"]`); if (r) r.checked = true; }
      if (info.reason === "settings.revision") { const sw = $r("#set-rev"); if (sw) sw.checked = !!s.revision; }
    });
    const offStore = DSA.store.on("saved", () => { if (root.isConnected) refreshBackup(); });
    const offErr = DSA.store.on("error", () => { if (root.isConnected) refreshBackup(); });
    if (ctx.params.section) requestAnimationFrame(() => { const t = document.getElementById(ctx.params.section); if (t) t.scrollIntoView({ block: "start" }); });
    return () => { offStore(); offErr(); offSync(); };
  }

  // ================================================================ #/settings/sources
  function sourcesScreen(root) {
    const C = DSA.C || {}, meta = C.meta || {};
    const sources = Array.isArray(C.sources) ? C.sources : [];
    const groups = U.groupBy(sources, s => s.group || s.category || s.kind || "Other sources");
    const problems = Object.values(C.problems || {});
    const lessons = Object.values(C.modules || {}).reduce((a, m) => a + Object.keys(m.lessons || {}).length, 0);
    const when = s => s.checked || s.dated || s.date || s.accessed || null;
    root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Settings", href: "#/settings" }, { label: "Versions & sources" }], title: "Versions & sources", lead: "Where the facts in this course come from and when each one was last checked." })}
      <div class="grid-2">
        ${ui.card({ title: "This build", icon: "info", level: 2, body: html`<dl class="meta-list">
            <dt>Built</dt><dd>${meta.builtAt ? U.fmtDateTime(meta.builtAt) : "unknown"}${meta.dev ? html` ${ui.badge("Development build", "warn")}` : ""}</dd>
            <dt>Java for runs</dt><dd>${meta.java || "not recorded yet"}</dd>
            <dt>Facts dated</dt><dd>${meta.factsDated ? U.fmtDate(meta.factsDated) : "not set"}</dd>
            <dt>Data version</dt><dd>${meta.schemaVersion || DSA.store.SCHEMA} (storage key <code>${meta.storageKey || DSA.store.KEY}</code>)</dd>
          </dl>` })}
        ${ui.card({ title: "Contents", icon: "learn", level: 2, body: html`<dl class="meta-list">
            <dt>Modules</dt><dd class="num">${Object.keys(C.modules || {}).length} written of ${DSA.course.modules().length}</dd>
            <dt>Lessons</dt><dd class="num">${lessons}</dd>
            <dt>Problem pages</dt><dd class="num">${problems.length} (${problems.filter(p => p.ready).length} with a Java run)</dd>
            <dt>Extra problems</dt><dd class="num">${(C.extras || []).length}</dd>
            <dt>Interview questions</dt><dd class="num">${(C.questions || []).length}</dd>
            <dt>Glossary terms</dt><dd class="num">${(C.glossary || []).length}</dd>
          </dl>` })}
      </div>
      <section class="section" aria-labelledby="src-h">
        <h2 id="src-h">Sources</h2>
        ${sources.length ? Object.entries(groups).map(([g, list]) => html`<h3 class="mt-4">${g}</h3><ul class="list-plain list-rows sources" role="list">${list.map(s => html`<li><div class="grow"><p class="mb-0">${s.url ? html`<a href="${s.url}">${s.title || s.url}</a>` : s.title || ""}</p>${s.note || s.notes ? html`<p class="muted small mb-0">${s.note || s.notes}</p>` : ""}</div><span class="muted small nowrap">${when(s) ? `Checked ${U.fmtDate(when(s), { noWeekday: true })}` : "Date not recorded"}</span></li>`)}</ul>`)
          : ui.empty({ icon: "reference", level: 3, title: "No sources listed yet", msg: "The sources are added with the course content (src/content/sources.js)." })}
      </section>`);
  }

  // ================================================================ #/settings/import (90-day guide)
  const DEFECTS = { none: null, contract: "contract", choice: "wrong-technique", bound: "off-by-one", state: "state-leak", invariant: "invariant", update: "update-order", edge: "edge-case", overflow: "overflow", null: "null-pointer", visited: "visited", base: "recursion", greedy: "greedy", mod: "modulo", io: "io", other: "other" };
  const NOTE_LABELS = { contract: "Contract", committed: "Committed approach", hint: "Hint", invariant: "Invariant", note: "Note", notes: "Notes", trap: "Trap", idea: "Idea" };
  /** "LC34" → "P0034", "CSES1068" → "CSES1068"; anything else → null. */
  function mapId(gid) {
    const s = String(gid || "").trim();
    let m = /^LC0*(\d{1,4})$/i.exec(s);
    if (m) return "P" + m[1].padStart(4, "0");
    m = /^CSES0*(\d+)$/i.exec(s);
    if (m) return "CSES" + m[1];
    return null;
  }
  const outcomeOf = e => (e.solved === false ? "failed" : +e.hint >= 4 ? "read" : +e.hint >= 1 ? "hinted" : "clean");
  const dayOf = v => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
  const humanKey = k => NOTE_LABELS[k] || k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase());
  const STATUS_RANK = { attempted: 1, solved: 2, mastered: 3 };

  /**
   * read(obj, { fromBrowser }) → { ok, errors, plan: { attempts, retries, notes, mocks, problems },
   * summary }. Validates app === "dsa90" (the bare data object is accepted from the browser key).
   */
  function read90(obj, opts = {}) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return { ok: false, errors: ["This is not a 90-day guide export: it does not contain a JSON object."] };
    let data;
    if (obj.app === "dsa90") data = obj.data;
    else if (opts.fromBrowser && (obj.log || obj.settings || obj.problems)) data = obj;
    else return { ok: false, errors: [obj.app === "dsa-mastery" ? "This is a DSA Mastery backup. Import it under Settings → Backup and restore." : "This file is not a 90-day guide export (its \"app\" field is not \"dsa90\")."] };
    if (!data || typeof data !== "object") return { ok: false, errors: ["The export has no data section."] };
    const d = DSA.store.data;
    const have = { attempts: new Set(d.attempts.map(a => a.id)), retries: new Set(d.retries.map(r => r.id)), mocks: new Set(d.mocks.map(m => m.id)) };
    const plan = { attempts: [], retries: [], notes: {}, mocks: [], problems: {} };
    const skipped = { attempts: 0, retries: 0, mocks: 0, notes: 0 };
    const unmapped = new Map();
    const note = (gid, pid, title) => {
      if (!DSA.course.problem(pid || "")) { const u = unmapped.get(gid) || { id: gid, mapped: pid, title: title || "", count: 0 }; u.count++; if (!u.title && title) u.title = title; unmapped.set(gid, u); }
    };
    const log = Array.isArray(data.log) ? data.log : [];
    const dates = [];
    log.forEach((e, i) => {
      if (!e || typeof e !== "object") return;
      const gid = String(e.problem || "");
      const pid = mapId(gid) || gid || "unknown";
      const inCourse = !!DSA.course.problem(pid);
      note(gid, mapId(gid), e.problemTitle);
      const id = "dsa90-" + (e.id != null ? e.id : i);
      const date = dayOf(e.date);
      if (date) dates.push(date);
      const bug = {};
      for (const k of ["input", "expected", "observed", "first", "cause", "repair"]) if (e[k] != null && String(e[k]).trim()) bug[k] = String(e[k]).slice(0, 400);
      const defect = e.defect == null || e.defect === "" ? null : e.defect in DEFECTS ? DEFECTS[e.defect] : "other";
      if (have.attempts.has(id)) skipped.attempts++;
      else plan.attempts.push(Object.assign({
        id, problem: pid, date, minutes: Math.max(0, Math.round(+e.minutes || 0)), hint: U.clamp(Math.round(+e.hint || 0), 0, 4),
        outcome: outcomeOf(e), defect, stages: [], mode: "imported", sessionId: null, seenBefore: e.seen === "yes"
      }, inCourse ? {} : { external: true, title: e.problemTitle || gid }, e.explain ? { explain: String(e.explain).slice(0, 600) } : {}, Object.keys(bug).length ? { bug } : {}));
      (Array.isArray(e.retries) ? e.retries : []).forEach((r, j) => {
        if (!r || r.status) return;                                  // only pending retries
        const rid = `dsa90-r-${e.id != null ? e.id : i}-${j}`;
        if (have.retries.has(rid)) { skipped.retries++; return; }
        plan.retries.push({ id: rid, problem: pid, kind: "idea", due: dayOf(r.due) || date || U.todayISO(), status: "", attempt: id, source: "dsa90" });
      });
      if (inCourse) {
        const st = e.solved === false ? "attempted" : "solved";
        const cur = plan.problems[pid];
        if (!cur || STATUS_RANK[st] > STATUS_RANK[cur]) plan.problems[pid] = st;
      }
    });
    for (const [gid, rec] of Object.entries(data.problems && typeof data.problems === "object" ? data.problems : {})) {
      if (!rec || typeof rec !== "object") continue;
      const lines = Object.entries(rec).filter(([, v]) => (typeof v === "string" && v.trim()) || typeof v === "number").map(([k, v]) => `${humanKey(k)}: ${String(v).trim()}`);
      if (!lines.length) continue;
      const pid = mapId(gid) || gid;
      const text = "From the 90-day guide:\n" + lines.join("\n");
      const cur = d.notes[pid];
      if (cur && cur.includes(text)) { skipped.notes++; continue; }
      plan.notes[pid] = text;
      note(gid, mapId(gid), "");
    }
    const start = dayOf(data.settings && data.settings.start);
    for (const [day, m] of Object.entries(data.mocks && typeof data.mocks === "object" ? data.mocks : {})) {
      if (!m || typeof m !== "object") continue;
      const id = "dsa90-mock-" + day;
      if (have.mocks.has(id)) { skipped.mocks++; continue; }
      const scores = {};
      for (const [k, v] of Object.entries(m)) if (typeof v === "number" || (typeof v === "string" && v.trim() !== "" && !isNaN(+v))) scores[k] = U.clamp(+v, 0, 4);
      plan.mocks.push({ id, date: start && /^\d+$/.test(day) ? U.addDays(start, +day - 1) : null, format: "dsa90", day: /^\d+$/.test(day) ? +day : null, problems: [], scores, legacy: true, notes: `Imported from the 90-day guide (day ${day}); its own 0–4 rubric.` });
    }
    dates.sort();
    const summary = {
      counts: { attempts: plan.attempts.length, retries: plan.retries.length, notes: Object.keys(plan.notes).length, mocks: plan.mocks.length },
      skipped, unmapped: Array.from(unmapped.values()).sort((a, b) => a.id.localeCompare(b.id)), from: dates[0] || null, to: dates[dates.length - 1] || null,
      version: obj.version || null, exported: obj.exported || null
    };
    return { ok: true, errors: [], plan, summary };
  }
  /** Applies a plan from read() in one store update (with an undo checkpoint first). */
  async function apply90(res) {
    await DSA.store.checkpoint("90-day import");
    const p = res.plan;
    DSA.store.update(d => {
      d.attempts.push(...p.attempts);
      d.attempts.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
      d.retries.push(...p.retries);
      for (const [pid, text] of Object.entries(p.notes)) d.notes[pid] = d.notes[pid] ? d.notes[pid] + "\n\n" + text : text;
      d.mocks.push(...p.mocks);
      for (const [pid, stt] of Object.entries(p.problems)) {
        const cur = d.problems[pid] || {};
        d.problems[pid] = Object.assign({}, cur, { seen: true, status: STATUS_RANK[cur.status] >= STATUS_RANK[stt] ? cur.status : stt });
      }
      d.imports.push({ from: "dsa90", at: new Date().toISOString(), summary: res.summary.counts });
    }, { now: true, reason: "import-dsa90" });
    return res.summary.counts;
  }
  DSA.importers = Object.assign(DSA.importers || {}, { dsa90: { read: read90, apply: apply90, mapId } });

  function importScreen(root, args, ctx) {
    let browserText = null;
    try { browserText = window.localStorage.getItem("dsa90.v1"); } catch (e) { browserText = null; }   // read only, never written
    const previous = DSA.store.data.imports.filter(x => x.from === "dsa90");
    root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Settings", href: "#/settings" }, { label: "Import from the 90-day guide" }], title: "Import from the 90-day guide", lead: "Bring your attempt log, pending retries, problem notes and mock scores from the DSA 90-day guide. The guide's own data is never changed." })}
      ${previous.length ? ui.callout("info", html`<p class="mb-0">You imported from the guide on ${U.fmtDateTime(previous[previous.length - 1].at)}. Importing again adds only entries that are not here yet.</p>`, { title: "Imported before" }) : ""}
      <div class="grid-2">
        ${ui.card({ title: "From this browser", icon: "storage", level: 2, body: browserText ? html`<p>The guide's saved data was found in this browser.</p><button type="button" class="btn btn-primary" data-act="browser" data-testid="dsa90-browser">${ui.icon("download")}Read it from this browser</button>` : html`<p class="muted mb-0">No 90-day guide data was found in this browser. If you used the guide in another browser, export it there and choose the file here.</p>` })}
        ${ui.card({ title: "From a file", icon: "upload", level: 2, body: html`<p>Choose the .json file the guide exported.</p><input type="file" id="dsa90-file" class="file-input" accept=".json,application/json" data-testid="dsa90-file"><label class="btn btn-secondary" for="dsa90-file">${ui.icon("upload")}Choose a file…</label>` })}
      </div>
      <div id="dsa90-result" class="mt-4" aria-live="polite"></div>`);
    const out = root.querySelector("#dsa90-result");
    let res = null;

    function showErrors(errors) {
      res = null;
      out.innerHTML = String(ui.callout("bad", html`<ul class="mb-0">${errors.map(e => html`<li>${e}</li>`)}</ul>`, { title: "This cannot be imported" }));
    }
    function showSummary(r, source) {
      res = r;
      const s = r.summary, c = s.counts, k = s.skipped;
      const nothing = !c.attempts && !c.retries && !c.notes && !c.mocks;
      out.innerHTML = String(html`<section class="card" aria-labelledby="dsa90-sum-h">
          <h2 id="dsa90-sum-h">What will be imported</h2>
          <p class="muted">${source}${s.from ? ` · attempts from ${U.fmtDate(s.from)} to ${U.fmtDate(s.to)}` : ""}${s.exported ? ` · exported ${U.fmtDateTime(s.exported)}` : ""}</p>
          ${ui.table({ caption: "Entries by kind", compact: true, columns: [{ key: 0, label: "Kind", rowHeader: true }, { key: 1, label: "New", num: true }, { key: 2, label: "Already here", num: true }], rows: [
            ["Attempts (log entries, mode “imported”)", c.attempts, k.attempts], ["Pending retries (idea retries on their due dates)", c.retries, k.retries],
            ["Problem notes", c.notes, k.notes], ["Mock interviews (the guide's 0–4 rubric)", c.mocks, k.mocks]] })}
          ${s.unmapped.length ? html`<h3 class="h-sm mt-3">Not in this course (${s.unmapped.length})</h3><p class="hint">These stay as external entries with their titles.</p><ul class="chips list-plain" role="list">${s.unmapped.slice(0, 60).map(u => html`<li>${ui.chip(`${u.id}${u.title ? " · " + u.title : ""}${u.count > 1 ? ` (${u.count})` : ""}`)}</li>`)}</ul>${s.unmapped.length > 60 ? html`<p class="muted small">and ${s.unmapped.length - 60} more</p>` : ""}` : ""}
          <div class="btn-row mt-4"><button type="button" class="btn btn-primary" data-act="apply" data-testid="dsa90-apply"${nothing ? raw(" disabled") : ""}>${ui.icon("check")}Import ${U.plural(c.attempts + c.retries + c.notes + c.mocks, "entry", "entries")}</button><button type="button" class="btn btn-ghost" data-act="cancel">Cancel</button></div>
        </section>`);
      const h = out.querySelector("h2");
      if (h) { h.setAttribute("tabindex", "-1"); h.focus(); }
    }
    function load(text, source, fromBrowser) {
      const p = U.parseJSON(text);
      if (!p.ok) return showErrors(["The data is not valid JSON."]);
      const r = read90(p.value, { fromBrowser });
      if (!r.ok) return showErrors(r.errors);
      showSummary(r, source);
    }
    U.on(root, "click", "[data-act]", async (e, b) => {
      const act = b.dataset.act;
      if (act === "browser") {
        let t = null;
        try { t = window.localStorage.getItem("dsa90.v1"); } catch (err) { t = null; }
        if (t == null) return showErrors(["The guide's data is no longer in this browser."]);
        load(t, "From this browser (dsa90.v1)", true);
      } else if (act === "cancel") { res = null; out.innerHTML = ""; }
      else if (act === "apply" && res) {
        const c = await apply90(res);
        res = null;
        out.innerHTML = String(ui.callout("ok", html`<p class="mb-0">Imported ${U.plural(c.attempts, "attempt")}, ${U.plural(c.retries, "retry", "retries")}, ${U.plural(c.notes, "note")} and ${U.plural(c.mocks, "mock interview")}.</p>`, { title: "Import complete" }));
        ui.toast("The 90-day guide data was imported.", "ok", { action: { label: "Undo", onClick: undoNow } });
      }
    }, { signal: ctx.signal });
    U.on(root, "change", "#dsa90-file", async (e, input) => {
      const f = input.files && input.files[0];
      input.value = "";
      if (!f) return;
      try { load(await U.readFile(f), f.name, false); } catch (err) { showErrors(["The file could not be read."]); }
    }, { signal: ctx.signal });
  }

  DSA.router.register("settings", settingsScreen, { title: "Settings", nav: "settings" });
  DSA.router.register("settings/sources", sourcesScreen, { title: "Versions & sources", nav: "settings" });
  DSA.router.register("settings/import", importScreen, { title: "Import from the 90-day guide", nav: "settings" });
})();
