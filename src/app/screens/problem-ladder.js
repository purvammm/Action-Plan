/* problem-ladder.js · the attempt timer and the hint ladder of the problem page.
 * The attempt lives in state.problems[pid].live (start time, pauses, stop, hint level, the
 * ladder log), so the clock survives reloads. Hints arrive at their times (hint 1 at 20 min,
 * hint 2 at 28, the key idea at 33, the solution at 40; per mode in K.ladderFor) together with
 * a one-tap "Which stage am I stuck in?" question; they never show early unless the learner
 * asks, and asking is logged. The attempt stops at the weekday stop (40) or the cap (60), and
 * the solution protocol takes over. Milestones are announced (aria-live), seconds are not. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const K = (DSA.problemPage = DSA.problemPage || {});

  const LEVELS = [
    { level: 1, label: "Hint 1", sub: "a direction", key: "h1" },
    { level: 2, label: "Hint 2", sub: "the key invariant or state", key: "h2" },
    { level: 3, label: "The key idea", sub: "enough to code from", key: "idea" },
    { level: 4, label: "The full solution", sub: "the solution protocol", key: null }
  ];
  const at = m => (m == null ? "" : U.formatClock(m * 60));

  /**
   * The help due now, or null: { level, at, declined }. Every milestone whose time has come
   * (and whose level is not shown yet) asks again; the help offered is the next hint in order,
   * except at the solution milestone, which offers the full solution. A decline hides the
   * question until the next milestone.
   */
  function arrived(page, lv, ms) {
    const L = page.L();
    if (lv.level >= L.maxLevel) return null;
    const due = L.offers.filter(o => o.level > lv.level && o.level <= L.maxLevel && ms >= o.at * 60000);
    if (!due.length) return null;
    const mAt = Math.max(...due.map(o => o.at));
    const level = due.some(o => o.level === 4) ? 4 : lv.level + 1;
    return { level, at: mAt, declined: lv.ladder.some(e => e.declined && e.at === mAt) };
  }
  function nextMilestone(page, lv, ms) {
    const L = page.L();
    const off = L.offers.filter(o => o.level > lv.level && o.level <= L.maxLevel && ms < o.at * 60000).sort((a, b) => a.at - b.at)[0];
    const stop = L.stop != null && ms < L.stop * 60000 ? L.stop : null;
    if (off && (stop == null || off.at <= stop)) return off.level === lv.level + 1 || off.level === 4 ? `${LEVELS[off.level - 1].label} at ${at(off.at)}` : `More help at ${at(off.at)}`;
    if (stop != null) return `${page.stopName()} at ${at(stop)}`;
    if (L.target) return `Target: about ${L.target} minutes`;
    return "";
  }
  K.levelInfo = LEVELS;

  // ------------------------------------------------------------ markup
  function stageQuestion(level, kind) {
    const title = kind === "stop" ? "Which stage were you stuck in when the time ran out?" : "Which stage am I stuck in?";
    return html`<div class="pp-stages" role="group" aria-label="${title}"><p class="pp-stages-q">${title}</p><div class="pp-stage-btns">${K.stages().map(s => html`<button type="button" class="btn btn-secondary btn-sm" data-act="stage" data-level="${level}" data-kind="${kind}" data-stage="${s.id}" title="${s.question}">${s.label}</button>`)}</div></div>`;
  }
  function offerCard(page, lv, q) {
    const info = LEVELS[q.level - 1];
    const lead = q.asked ? html`You asked for <b>${info.label.toLowerCase()}</b> before its time. That is fine: asking is logged as a hint level.` : html`<b>${at(q.at)}</b>: time for help. ${info.label} (${info.sub}) is ready.`;
    return html`<div class="pp-offer" data-testid="hint-offer" data-level="${q.level}">
      <p class="pp-offer-lead">${ui.icon(q.level === 4 ? "eye" : "tip")}<span>${lead} Tap the stage you are stuck in to see it.</span></p>
      ${stageQuestion(q.level, q.asked ? "ask" : "offer")}
      <p class="btn-row mt-2">${q.asked ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="cancel-ask">Cancel</button>` : html`<button type="button" class="btn btn-ghost btn-sm" data-act="decline" data-level="${q.level}" data-at="${q.at}" data-testid="hint-decline">I am not stuck: keep it hidden</button>`}</p>
    </div>`;
  }
  function stopCard(page, lv) {
    const answered = lv.ladder.some(e => e.kind === "stop");
    const why = lv.stopReason === "cap" ? html`<b>Time is up at ${at(page.L().stop)}</b> (${page.stopName().toLowerCase()}).` : html`<b>You finished at ${K.clockText(K.elapsedMs(lv))}.</b>`;
    return html`<div class="pp-offer pp-stop" data-testid="attempt-stopped">
      <p class="pp-offer-lead">${ui.icon("clock")}<span>${why} ${lv.stopReason === "cap" ? "The solution protocol takes over: read the solution one step at a time, close it, write the code from memory, run the harness, then debrief." : "Run the harness if you have not, then fill in the debrief."}</span></p>
      ${lv.stopReason === "cap" && !answered ? html`${stageQuestion(0, "stop")}<p class="btn-row mt-2"><button type="button" class="btn btn-ghost btn-sm" data-act="stage" data-kind="stop" data-level="0" data-stage="">I had solved it</button></p>` : ""}
      <p class="btn-row mt-2"><a class="btn btn-primary btn-sm" href="#debrief">${ui.icon("edit")}Go to the debrief</a>${lv.stopReason === "cap" ? html`<a class="btn btn-secondary btn-sm" href="#solution">${ui.icon("eye")}Read the solution</a>` : ""}</p>
    </div>`;
  }
  function hintBody(page, n) {
    const info = LEVELS[n - 1];
    if (!info.key) return html`<p class="mb-0"><a href="#solution">The solution is unlocked below</a>: read it one step at a time.</p>`;
    const h = (page.p.hints || {})[info.key];
    return h ? html`<div class="prose">${raw(h)}</div>` : html`<p class="muted mb-0">This problem has no ${info.label.toLowerCase()}.</p>`;
  }

  /** The ladder section's body. */
  K.ladderHTML = function (page) {
    const L = page.L(), phase = page.phase(), lv = page.live(), p = page.p;
    const gate = page.gateOk();
    const ms = lv ? K.elapsedMs(lv) : 0;
    const levels = LEVELS.filter(x => x.level <= Math.max(L.maxLevel, phase === "review" || phase === "ended" ? 4 : 0) || (x.level === 4 && L.maxLevel >= 1));
    const mm = page.M;
    let intro;
    if (mm.oa) intro = html`No hints in an OA simulation. The clock runs for up to ${L.stop} minutes and cannot be paused; the solution opens after you submit.`;
    else if (mm.ladder === "warmup") intro = html`A 15-minute cap and one hint at 10 minutes. After the cap, read the solution one step at a time.`;
    else if (mm.ladder === "guided") intro = html`Hint 1 and the first step are given as a worked start. Ask for more only when you are stuck; asking is logged.`;
    else if (mm.ladder === "code") intro = html`Aim for 12–15 minutes from a blank editor. Hints appear only if you ask, and asking is logged.`;
    else intro = html`Hint 1 at ${at(L.offers[0].at)}, hint 2 at ${at(L.offers[1].at)}, the key idea at ${at(L.offers[2].at)} and the full solution at ${at(L.offers[3].at)}. ${lv ? (lv.weekday ? html`Today is a weekday, so the attempt stops at ${at(L.stop)}.` : html`At weekends the hard cap is ${at(L.stop)}.`) : html`Weekday attempts stop at ${at(K.timeLadder().weekdayStop)}; the hard cap at weekends is ${at(K.timeLadder().cap)}.`}`;

    // clock row
    let clock;
    if (page.foreign()) clock = "";
    else if (phase === "fresh" || phase === "review") {
      const last = page.lastAttempt();
      clock = html`<div class="pp-clockrow">${last && phase === "review" ? html`<p class="pp-last">${ui.icon("clock")}<span>Last attempt: ${U.fmtDate(last.date, { noWeekday: true })}, ${U.plural(last.minutes || 0, "minute")}, ${outcomeLabel(last.outcome)}.</span></p>` : ""}
        <button type="button" class="btn btn-primary" data-act="start" data-testid="attempt-start">${ui.icon("play")}${phase === "review" ? "Start a new attempt" : "Start the attempt"}</button>
        <p class="hint mb-0">${mm.noPause ? "The clock cannot be paused in this mode. " : ""}It keeps running if you reload or close the page.</p></div>`;
    } else {
      const paused = !!lv.pausedAt && !lv.stopped;
      clock = html`<div class="pp-clockrow"><p class="pp-clockline"><span class="pp-clock" data-clock role="timer" aria-label="Attempt time">${K.clockText(ms)}</span><span class="pp-state" data-clock-note>${lv.stopped ? (lv.stopReason === "cap" ? "Stopped: time is up" : "Stopped") : paused ? "Paused" : nextMilestone(page, lv, ms)}</span></p>
        <p class="btn-row mb-0">${lv.stopped ? "" : html`${L.pause ? html`<button type="button" class="btn btn-secondary btn-sm" data-act="${paused ? "resume" : "pause"}" data-testid="attempt-pause">${ui.icon(paused ? "play" : "pause")}${paused ? "Resume" : "Pause"}</button>` : html`<span class="badge badge-warn">${ui.icon("lock")}No pausing in this mode</span>`}
          <button type="button" class="btn btn-secondary btn-sm" data-act="finish" data-testid="attempt-finish">${ui.icon("check")}Finish and debrief</button>`}
          <button type="button" class="btn btn-ghost btn-sm" data-act="discard">${ui.icon("trash")}Discard this attempt</button></p></div>`;
    }

    // the question card (arrived offer, an early request, or the stop)
    let card = "";
    if (lv && !lv.stopped && !(lv.pausedAt)) {
      const a = arrived(page, lv, ms);
      const q = page.question && (page.question.level === lv.level + 1 || page.question.level === 4) && page.question.level > lv.level ? page.question : a && !a.declined ? Object.assign({ asked: false }, a) : null;
      if (q && gate) card = offerCard(page, lv, q);
      else if (q && !gate) card = html`<div class="pp-offer">${ui.icon("lock")}<span><b>${LEVELS[q.level - 1].label}</b> is ready, but it stays locked until you <a href="#gate">work the hand example</a>.</span></div>`;
    } else if (lv && lv.stopped) card = stopCard(page, lv);

    const worked = mm.worked && p.hints && p.hints.h1 ? html`<div class="pp-worked" data-testid="worked-start"><p class="pp-worked-title">${ui.icon("learn")}Worked start</p>
      <h3 class="pp-h4">Hint 1: a direction</h3><div class="prose">${raw(p.hints.h1)}</div>
      ${p.steps && p.steps[0] ? html`<h3 class="pp-h4">Step 1: ${p.steps[0].label}</h3><div class="prose">${raw(p.steps[0].html)}</div>` : ""}</div>` : "";

    const items = levels.map(x => {
      const n = x.level;
      const off = L.offers.find(o => o.level === n);
      const when = off ? at(off.at) : n === 4 && L.stop != null && phase !== "review" ? at(L.stop) : "";
      let state, body = "", action = "";
      const shown = phase === "review" || (lv && (lv.level >= n || (lv.stopped && (lv.after || 0) >= n)));
      if (phase === "review") {
        state = "open";
        body = x.key ? html`<details class="disclosure pp-hint-disc"><summary>${ui.icon("chevron")}Show ${x.label.toLowerCase()}</summary>${hintBody(page, n)}</details>` : html`<p class="mb-0"><a href="#solution">Read the solution below.</a></p>`;
      } else if (shown) { state = "shown"; body = hintBody(page, n); }
      else if (!gate && phase !== "fresh") { state = "locked"; action = html`<span class="pp-lock">${ui.icon("lock")}Locked until the <a href="#gate">hand example</a></span>`; }
      else if (phase === "fresh") { state = "wait"; action = html`<span class="muted small">Start the attempt first.</span>`; }
      else if (lv.stopped) { state = "after"; action = html`<button type="button" class="btn btn-secondary btn-sm" data-act="after" data-level="${n}">${ui.icon("eye")}Show ${x.label.toLowerCase()}</button>`; }
      else if (n > L.maxLevel) { state = "wait"; action = html`<span class="muted small">${n === 4 ? "Opens when the attempt ends." : "Not in this mode."}</span>`; }
      else if (n === lv.level + 1 || (n === 4 && L.ask)) {
        const a = off && ms >= off.at * 60000;
        state = a ? "ready" : "wait";
        if (L.ask || a) action = html`<button type="button" class="btn ${a ? "btn-primary" : "btn-secondary"} btn-sm" data-act="ask" data-level="${n}" data-testid="ask-${n}">${ui.icon(n === 4 ? "eye" : "tip")}${a ? `Show ${x.label.toLowerCase()}` : n === 4 ? "Read the solution now" : `Ask for ${x.label.toLowerCase()} now`}</button>`;
      } else { state = "wait"; action = html`<span class="muted small">After ${LEVELS[n - 2].label.toLowerCase()}.</span>`; }
      return html`<li class="pp-rung is-${state}" data-level="${n}" data-testid="rung-${n}"><div class="pp-rung-head"><span class="pp-rung-time">${when || "·"}</span><span class="pp-rung-name"><b>${x.label}</b> <span class="muted">· ${x.sub}</span></span>${state === "shown" ? ui.badge("Shown", "info", { icon: "eye" }) : state === "ready" ? ui.badge("Ready", "accent") : ""}</div>${action ? html`<div class="pp-rung-act">${action}</div>` : ""}${body ? html`<div class="pp-rung-body">${body}</div>` : ""}</li>`;
    });
    const stopRow = L.stop != null && !mm.oa ? html`<li class="pp-rung is-stop"><div class="pp-rung-head"><span class="pp-rung-time">${at(L.stop)}</span><span class="pp-rung-name"><b>${page.stopName()}</b></span></div></li>` : "";
    return html`<p class="muted">${intro}</p>${clock}${card}${worked}${levels.length ? html`<ol class="pp-ladder" aria-label="The time ladder">${items}${stopRow}</ol>` : ""}`;
  };

  /** The sticky attempt bar under the header. */
  K.barHTML = function (page) {
    const lv = page.live();
    if (!lv) return "";
    const ms = K.elapsedMs(lv);
    const paused = !!lv.pausedAt && !lv.stopped;
    const note = lv.stopped ? "Stopped" : paused ? "Paused" : nextMilestone(page, lv, ms);
    return html`<div class="pp-bar-in">${ui.icon("timer")}<span class="pp-bar-clock" data-clock>${K.clockText(ms)}</span><span class="pp-bar-note" data-clock-note>${note}</span>
      <span class="pp-bar-actions">${lv.stopped ? html`<a class="btn btn-primary btn-sm" href="#debrief">Debrief</a>` : html`${page.L().pause ? html`<button type="button" class="btn btn-ghost btn-sm" data-act="${paused ? "resume" : "pause"}" aria-label="${paused ? "Resume the attempt" : "Pause the attempt"}">${ui.icon(paused ? "play" : "pause")}<span class="hide-mobile">${paused ? "Resume" : "Pause"}</span></button>` : ""}<a class="btn btn-ghost btn-sm" href="#ladder" aria-label="Hints">${ui.icon("tip")}<span class="hide-mobile">Hints</span></a>`}</span></div>`;
  };

  const OUT = { clean: "clean solve", hinted: "solved with hints", read: "read the solution", failed: "not solved" };
  function outcomeLabel(o) { return OUT[o] || o || "logged"; }
  K.outcomeLabel = outcomeLabel;

  // ------------------------------------------------------------ behaviour
  K.bindLadder = function (page) {
    const { root, signal, pid } = page;
    const L = () => page.L();
    function stop(reason, atMs) {
      K.updateRec(pid, r => {
        const lv = r.live;
        if (!lv || lv.stopped) return;
        if (lv.pausedAt) { lv.paused += Date.now() - lv.pausedAt; lv.pausedAt = null; }
        lv.stopped = atMs != null ? lv.started + (lv.paused || 0) + atMs : Date.now();
        lv.stopReason = reason;
      }, "attempt-stop");
      page.refresh(["ladder", "bar", "solution", "debrief", "six"]);
    }
    function reveal(level, stage, kind) {
      const lv = page.live();
      if (!lv) return;
      K.updateRec(pid, r => {
        const x = r.live;
        if (!x) return;
        const min = K.minutes(K.elapsedMs(x));
        if (kind === "stop") { x.ladder.push({ level: x.level, min, stage: stage || null, kind: "stop" }); return; }
        if (x.stopped) { x.after = Math.max(x.after || 0, level); return; }
        if (level <= x.level || level > L().maxLevel) return;
        x.level = level;
        x.ladder.push({ level, min, stage: stage || null, asked: kind === "ask" });
      }, "hint");
      page.question = null;
      page.refresh(["ladder", "bar", "solution", "debrief"]);
      if (kind === "stop") { ui.announce(stage ? `Logged: stuck at "${K.stageLabel(stage)}".` : "Logged: solved before the time ran out."); return; }
      ui.announce(`${LEVELS[level - 1].label} is shown.`);
      const target = level === 4 ? root.querySelector("#solution") : root.querySelector(`[data-testid="rung-${level}"]`);
      if (target) { target.scrollIntoView({ block: "start", behavior: U.reducedMotion() ? "auto" : "smooth" }); if (level === 4) { const b = target.querySelector("[data-act=sol-next], h2"); if (b) { if (!b.hasAttribute("tabindex") && b.tagName === "H2") b.tabIndex = -1; b.focus({ preventScroll: true }); } } }
    }
    U.on(root, "click", "[data-act]", (e, b) => {
      const act = b.dataset.act, level = +b.dataset.level || 0;
      if (act === "start") {
        if (page.foreign()) return;
        K.updateRec(pid, r => { r.live = K.newLive({ mode: page.mode, session: page.sessionId, retry: page.retryId }); r.sol = page.M.worked ? 1 : 0; if (r.seen == null && page.p.seenInGuide) r.seen = true; }, "attempt-start");
        page.question = null;
        page.refresh(["ladder", "bar", "solution", "debrief", "six", "header"]);
        ui.announce("The attempt has started. The clock is running.");
        const ed = page.editor && page.editor.textarea;
        if (page.mode === "code" && ed) page.editor.focus();
      } else if (act === "pause" || act === "resume") {
        if (!L().pause) return;
        K.updateRec(pid, r => {
          const lv = r.live; if (!lv || lv.stopped) return;
          if (act === "pause" && !lv.pausedAt) lv.pausedAt = Date.now();
          if (act === "resume" && lv.pausedAt) { lv.paused += Date.now() - lv.pausedAt; lv.pausedAt = null; }
        }, "attempt-pause");
        page.refresh(["ladder", "bar"]);
        ui.announce(act === "pause" ? "Paused." : "Resumed.");
      } else if (act === "finish") {
        stop("finish");
        ui.announce("The attempt has stopped. Fill in the debrief.");
        const d = root.querySelector("#debrief");
        if (d) { d.scrollIntoView({ block: "start" }); const f = d.querySelector("input, select, textarea, button"); if (f) f.focus({ preventScroll: true }); }
      } else if (act === "discard") {
        ui.confirm({ title: "Discard this attempt?", message: "The clock, the hints you used and the stages you logged are removed. Your code draft and your answers stay.", okLabel: "Discard", danger: true }).then(ok => {
          if (!ok) return;
          K.updateRec(pid, r => { delete r.live; }, "attempt-discard");
          page.question = null;
          page.refresh(["ladder", "bar", "solution", "debrief", "six", "header"]);
          ui.toast("Attempt discarded.", "info");
        });
      } else if (act === "ask") {
        if (!page.gateOk()) return;
        const lv = page.live();
        if (!lv || lv.stopped || level <= lv.level || (level !== lv.level + 1 && level !== 4) || level > L().maxLevel) return;
        const off = L().offers.find(o => o.level === level);
        const due = off && K.elapsedMs(lv) >= off.at * 60000;
        page.question = { level, at: off ? off.at : null, asked: !due };
        page.refresh(["ladder"]);
        const first = root.querySelector('[data-testid="hint-offer"] [data-act="stage"]');
        if (first) first.focus();
      } else if (act === "cancel-ask") {
        page.question = null; page.refresh(["ladder"]);
        const btn = root.querySelector('[data-act="ask"]'); if (btn) btn.focus();
      } else if (act === "decline") {
        K.updateRec(pid, r => { const lv = r.live; if (lv) lv.ladder.push({ level, at: +b.dataset.at || 0, min: K.minutes(K.elapsedMs(lv)), stage: null, declined: true }); }, "hint");
        page.refresh(["ladder"]);
        ui.announce(`${LEVELS[level - 1].label} stays hidden. You can open it from the ladder at any time.`);
      } else if (act === "stage") {
        const kind = b.dataset.kind;
        reveal(level, b.dataset.stage, kind === "ask" ? "ask" : kind === "stop" ? "stop" : "offer");
      } else if (act === "after") {
        reveal(level, null, "after");
      }
    }, { signal });

    // ticking: the clock text every second, milestones when they arrive
    let lastSec = -1;
    function tick() {
      const lv = page.live();
      if (!lv) return;
      const ms = K.elapsedMs(lv);
      const sec = Math.floor(ms / 1000);
      if (sec !== lastSec) {
        lastSec = sec;
        for (const c of root.querySelectorAll("[data-clock]")) c.textContent = K.clockText(ms);
      }
      if (lv.stopped || lv.pausedAt) return;
      const Lc = L();
      if (Lc.stop != null && ms >= Lc.stop * 60000) {
        stop("cap", Lc.stop * 60000);
        ui.announce(`Time is up: ${page.stopName().toLowerCase()} at ${Lc.stop} minutes. Read the solution one step at a time, then debrief.`);
        return;
      }
      const a = arrived(page, lv, ms);
      if (a && !(lv.announced || []).includes(a.at)) {
        K.updateRec(pid, r => { if (r.live) r.live.announced = (r.live.announced || []).concat(a.at); }, "hint-arrived");
        page.refresh(["ladder", "bar"]);
        ui.announce(`${at(a.at)}: ${LEVELS[a.level - 1].label.toLowerCase()} is ready if you need it. Which stage are you stuck in?`);
      } else if (sec % 15 === 0) {
        for (const c of root.querySelectorAll("[data-clock-note]")) c.textContent = nextMilestone(page, lv, ms);
      }
    }
    const iv = setInterval(tick, 1000);
    const vis = () => { if (document.visibilityState === "visible") tick(); };
    document.addEventListener("visibilitychange", vis, { signal });
    tick();
    return () => clearInterval(iv);
  };
})();
