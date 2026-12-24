/* progress.js · #/progress and #/progress/report (brief A9 P4, A11, B2; ARCHITECTURE §7).
 * The headline first: delayed retention (idea retries at +14 days, code retries at +30 days),
 * patterns mastered and the time-to-solve trend for mediums. Then hint dependence, the defect
 * Pareto, mock rubric trends, OA scores, readiness with its formula, completion overall and per
 * module, mastery (quiz accuracy and flashcard recall), minutes logged, the 12-week heatmap, the
 * weakest areas with links, and the P4 interview performance record as a one-page report.
 * Also DSA.charts: accessible inline-SVG line and bar charts, each with a data-table toggle. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw, esc } = U;

  // ================================================================ DSA.charts
  const narrow = () => !!(window.matchMedia && window.matchMedia("(max-width: 640px)").matches);
  const fmtPct = v => (v == null ? "–" : Math.round(100 * v) + "%");
  const MARKS = ["circle", "square", "triangle", "diamond", "cross"];
  const DASH = ["", "6 4", "2 4", "10 4 2 4", "12 6"];
  function marker(kind, x, y, cls) {
    if (kind === "square") return `<rect class="${cls}" x="${x - 3.5}" y="${y - 3.5}" width="7" height="7"/>`;
    if (kind === "triangle") return `<path class="${cls}" d="M${x} ${y - 4.5}L${x + 4.5} ${y + 3.5}L${x - 4.5} ${y + 3.5}Z"/>`;
    if (kind === "diamond") return `<path class="${cls}" d="M${x} ${y - 5}L${x + 5} ${y}L${x} ${y + 5}L${x - 5} ${y}Z"/>`;
    if (kind === "cross") return `<path class="${cls} ch-crossmark" d="M${x - 4} ${y - 4}L${x + 4} ${y + 4}M${x + 4} ${y - 4}L${x - 4} ${y + 4}"/>`;
    return `<circle class="${cls}" cx="${x}" cy="${y}" r="3.6"/>`;
  }
  function niceMax(v) { const s = [1, 2, 3, 4, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 100, 120, 150, 180, 200, 240, 300, 400, 500, 600, 900, 1200]; return s.find(x => x >= v) || Math.ceil(v / 100) * 100; }
  /** Four or five round ticks from 0 that cover v: 47 → 0, 15, 30, 45, 60. */
  function niceTicks(v) {
    const raw = Math.max(v, 1) / 4, steps = [1, 2, 2.5, 5, 10, 15, 20, 25, 30, 50, 60, 100, 120, 150, 200, 250, 300, 500];
    const step = steps.find(s => s >= raw) || Math.ceil(raw / 100) * 100;
    const out = [];
    for (let t = 0; t < v + step - 1e-9; t += step) out.push(+t.toFixed(4));
    if (out.length < 2) out.push(step);
    return out;
  }
  const tableToggle = (id, tbl) => html`<button type="button" class="btn btn-ghost btn-sm ch-toggle" data-act="table" aria-expanded="false" aria-controls="tbl-${id}" data-testid="table-toggle">${ui.icon("grid")}<span>Show the data table</span></button><div class="ch-table" id="tbl-${id}" hidden>${tbl}</div>`;
  /**
   * line({ id, title, label, xLabels, series: [{ name, values }], yMin, yMax, ticks, fmt, unit, table })
   * → a <figure> with an SVG line chart (role="img", label = the summary), a legend that uses
   * dashes and marker shapes as well as colour, and a data-table toggle.
   */
  function line(o) {
    const W = narrow() ? 360 : 640, H = 230, L = 44, R = 12, T = 12, B = 34;
    const n = o.xLabels.length;
    const vals = o.series.flatMap(s => s.values).filter(v => v != null);
    const lo = o.yMin != null ? o.yMin : 0;
    const auto = niceTicks(Math.max(1, ...vals) * 1.08);          // a little headroom above the highest point
    const hi = o.yMax != null ? o.yMax : auto[auto.length - 1];
    const ticks = o.ticks || (o.yMax != null ? [lo, lo + (hi - lo) / 4, lo + (hi - lo) / 2, lo + 3 * (hi - lo) / 4, hi] : auto);
    const fmt = o.fmt || (v => String(Math.round(v)));
    const x = i => L + (W - L - R) * (n <= 1 ? 0.5 : i / (n - 1));
    const y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo || 1));
    const every = Math.max(1, Math.ceil(n / (narrow() ? 4 : 8)));
    let svg = `<g class="ch-grid">${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/><text class="ch-tick" x="${L - 6}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${esc(fmt(t))}</text>`).join("")}</g>`;
    const lastShown = Math.floor((n - 1) / every) * every;
    const showX = i => i % every === 0 || (i === n - 1 && i - lastShown >= every / 2 && o.xLabels[i] !== o.xLabels[lastShown]);
    svg += `<g class="ch-x">${o.xLabels.map((lb, i) => (showX(i) ? `<text class="ch-tick" x="${x(i).toFixed(1)}" y="${H - B + 18}" text-anchor="middle">${esc(lb)}</text>` : "")).join("")}</g>`;
    o.series.forEach((s, si) => {
      let d = "", pen = false;
      s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; pen = true; });
      svg += `<g class="ch-series ch-s${si % 5}"><path class="ch-line" d="${d}"${DASH[si % 5] ? ` stroke-dasharray="${DASH[si % 5]}"` : ""}/>${s.values.map((v, i) => (v == null || s.noMarks ? "" : marker(MARKS[si % 5], +x(i).toFixed(1), +y(v).toFixed(1), "ch-mark"))).join("")}</g>`;
    });
    const legend = o.series.length > 1 ? html`<ul class="ch-legend list-plain" role="list">${o.series.map((s, si) => html`<li><svg viewBox="0 0 30 12" width="30" height="12" aria-hidden="true" class="ch-s${si % 5}"><path class="ch-line" d="M1 6H29"${DASH[si % 5] ? raw(` stroke-dasharray="${DASH[si % 5]}"`) : ""}/>${raw(marker(MARKS[si % 5], 15, 6, "ch-mark"))}</svg>${s.name}</li>`)}</ul>` : "";
    return html`<figure class="ch" data-testid="chart" data-chart="${o.id}"><figcaption class="ch-cap">${o.title}</figcaption>
      <svg class="ch-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.label}" preserveAspectRatio="xMidYMid meet">${raw(svg)}</svg>${legend}
      ${o.table ? tableToggle(o.id, o.table) : ""}</figure>`;
  }
  /**
   * bars({ id, title, label, bars: [{ label, value, text }], max, fmt, cumulative: [0–1], horizontal, table })
   * → an SVG bar chart (vertical, or horizontal for long category names) with value labels.
   */
  function bars(o) {
    const fmt = o.fmt || (v => String(Math.round(v)));
    const max = o.max != null ? o.max : niceMax(Math.max(1, ...o.bars.map(b => b.value || 0)));
    let svg, W, H;
    if (o.horizontal) {
      W = narrow() ? 360 : 640; const LW = narrow() ? 130 : 230, RW = narrow() ? 74 : 110, row = 26;
      H = 10 + row * o.bars.length;
      const len = v => (W - LW - RW) * (v / (max || 1));
      const cut = s => (s.length > (narrow() ? 18 : 34) ? s.slice(0, narrow() ? 17 : 33) + "…" : s);
      svg = o.bars.map((b, i) => { const yy = 6 + i * row; return `<g class="ch-hbar"><title>${esc(b.label)}: ${esc(b.text || fmt(b.value))}</title><text class="ch-tick ch-hlabel" x="${LW - 8}" y="${yy + 15}" text-anchor="end">${esc(cut(b.label))}</text><rect class="ch-bar" x="${LW}" y="${yy + 3}" width="${Math.max(1, len(b.value)).toFixed(1)}" height="${row - 9}" rx="3"/><text class="ch-val" x="${(LW + len(b.value) + 6).toFixed(1)}" y="${yy + 15}">${esc(b.text || fmt(b.value))}</text></g>`; }).join("");
    } else {
      W = narrow() ? 360 : 640; H = 220; const L = 40, R = 10, T = 16, B = 34;
      const n = o.bars.length, slot = (W - L - R) / Math.max(1, n), bw = Math.min(34, slot * 0.66);
      const y = v => T + (H - T - B) * (1 - v / (max || 1));
      const every = Math.max(1, Math.ceil(n / (narrow() ? 4 : 12)));
      svg = `<g class="ch-grid">${[0, max / 2, max].map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/><text class="ch-tick" x="${L - 6}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${esc(fmt(t))}</text>`).join("")}</g>`;
      svg += o.bars.map((b, i) => { const cx = L + slot * i + slot / 2, v = b.value || 0; return `<g><title>${esc(b.label)}: ${esc(b.text || fmt(v))}</title><rect class="ch-bar${b.muted ? " is-muted" : ""}" x="${(cx - bw / 2).toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0, H - B - y(v)).toFixed(1)}" rx="3"/>${b.value != null && !narrow() ? `<text class="ch-val" x="${cx.toFixed(1)}" y="${(y(v) - 4).toFixed(1)}" text-anchor="middle">${esc(b.short != null ? b.short : fmt(v))}</text>` : ""}${i % every === 0 || i === n - 1 ? `<text class="ch-tick" x="${cx.toFixed(1)}" y="${H - B + 18}" text-anchor="middle">${esc(b.axis || b.label)}</text>` : ""}</g>`; }).join("");
      if (o.cumulative) {
        const cy = v => T + (H - T - B) * (1 - v);
        const d = o.cumulative.map((v, i) => `${i ? "L" : "M"}${(L + slot * i + slot / 2).toFixed(1)} ${cy(v).toFixed(1)}`).join("");
        svg += `<g class="ch-series ch-s1"><path class="ch-line" d="${d}" stroke-dasharray="6 4"/>${o.cumulative.map((v, i) => marker("diamond", +(L + slot * i + slot / 2).toFixed(1), +cy(v).toFixed(1), "ch-mark")).join("")}</g>`;
      }
    }
    return html`<figure class="ch" data-testid="chart" data-chart="${o.id}"><figcaption class="ch-cap">${o.title}</figcaption>
      <svg class="ch-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.label}" preserveAspectRatio="xMidYMid meet">${raw(svg)}</svg>${o.legend || ""}
      ${o.table ? tableToggle(o.id, o.table) : ""}</figure>`;
  }
  /** Wires the data-table toggles inside root. */
  function wire(root, signal) {
    U.on(root, "click", '[data-act="table"]', (e, b) => {
      const box = root.querySelector("#" + b.getAttribute("aria-controls"));
      const open = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", String(open));
      b.querySelector("span").textContent = open ? "Hide the data table" : "Show the data table";
      box.hidden = !open;
      if (open && ui.markScrollable) ui.markScrollable(box);
    }, { signal });
  }
  DSA.charts = { line, bars, wire, fmtPct };

  // ================================================================ sections
  const empty = (title, msg) => ui.empty({ icon: "trend", level: 3, title, msg });
  function headline(M) {
    const ret = M.retention, tts = M.tts, pats = M.patterns.filter(p => p.tier >= 1);
    const mastered = pats.filter(p => p.status === "mastered").length, t12 = pats.filter(p => p.tier <= 2), m12 = t12.filter(p => p.status === "mastered").length;
    const rateText = r => (r.total ? fmtPct(r.rate) : "–");
    return html`<div class="stats pg-head" data-testid="progress-headline">
      ${ui.stat({ label: "Delayed retention", icon: "refresh", value: html`<span data-testid="ret-idea">${rateText(ret.idea)}</span><span class="pg-slash"> · </span><span data-testid="ret-code">${rateText(ret.code)}</span>`, sub: `Idea retries at +14 days (${ret.idea.pass} of ${ret.idea.total}) · code retries at +30 days (${ret.code.pass} of ${ret.code.total})` })}
      ${ui.stat({ label: "Patterns mastered", icon: "atlas", value: html`<span data-testid="patterns-mastered">${mastered}</span>`, unit: `of ${pats.length}`, sub: `Tier 1–2: ${m12} of ${t12.length}` })}
      ${ui.stat({ label: "Time to solve a medium", icon: "timer", value: html`<span data-testid="tts-median">${tts.median != null ? Math.round(tts.median) : "–"}</span>`, unit: tts.median != null ? "min" : "", sub: tts.change != null ? `Median of the last 5: ${Math.abs(Math.round(tts.change)) < 1 ? "the same as" : `${U.plural(Math.abs(Math.round(tts.change)), "minute")} ${tts.change < 0 ? "faster than" : "slower than"}`} the 5 before` : tts.points.length ? `Median of ${U.plural(Math.min(5, tts.points.length), "solve")}` : "No medium solved yet" })}
    </div>
    <p class="muted small pg-why">These lead because performance during practice is a poor guide to learning: what you can still do two weeks or a month later is.</p>`;
  }
  function ttsChart(M) {
    const pts = M.tts.points;
    if (!pts.length) return empty("No medium solved yet", "Solve a medium in a practice, weekly, OA or mock session and its time appears here.");
    return line({ id: "tts", title: "Minutes to solve a medium, attempt by attempt", xLabels: pts.map(p => U.fmtShort(p.date)),
      series: [{ name: "Each solve", values: pts.map(p => p.minutes) }, { name: "Rolling median of 5", values: M.tts.rolling.map(p => p.minutes), noMarks: true }],
      label: `Minutes to solve mediums: ${U.plural(pts.length, "solve")} from ${U.fmtDate(pts[0].date)} to ${U.fmtDate(pts[pts.length - 1].date)}; the median of the last five is ${Math.round(M.tts.median)} minutes.`,
      table: ui.table({ caption: "Medium solves", compact: true, columns: [{ key: "date", label: "Date", rowHeader: true, render: r => U.fmtDate(r.date) }, { key: "problem", label: "Problem", render: r => DSA.course.label(r.problem) }, { key: "minutes", label: "Minutes", num: true }, { key: "hint", label: "Hint level", num: true }], rows: pts }) });
  }
  function retentionTable(M) {
    const rows = M.retention.byOffset;
    if (!rows.length) return html`<p class="muted small">No retry completed yet. Idea retries come up in review blocks, code retries on Saturdays.</p>`;
    return bars({ id: "ret", title: "Retry pass rate by delay", horizontal: true, max: 1, fmt: fmtPct,
      bars: rows.map(r => ({ label: `${r.kind === "idea" ? "Idea" : "Code"} retry ${r.label}`, value: r.rate, text: `${fmtPct(r.rate)} (${r.pass} of ${r.total})` })),
      label: `Retry pass rates: ${rows.map(r => `${r.kind} retries at ${r.label} ${fmtPct(r.rate)}`).join("; ")}.`,
      table: ui.table({ caption: "Retry pass rate by delay", compact: true, columns: [{ key: "kind", label: "Kind", rowHeader: true }, { key: "label", label: "Delay" }, { key: "pass", label: "Passed", num: true }, { key: "total", label: "Done", num: true }, { key: "rate", label: "Rate", num: true, render: r => fmtPct(r.rate) }], rows }) });
  }
  function hintChart(M) {
    const rows = M.hints.rows;
    if (!M.hints.attempts) return empty("No attempts yet", "Hint dependence shows how often your independent attempts needed hints, week by week.");
    return bars({ id: "hints", title: "Share of attempts that used hints, last 12 weeks", max: 1, fmt: fmtPct,
      bars: rows.map(r => ({ label: `Week of ${U.fmtShort(r.week)}`, axis: U.fmtShort(r.week), value: r.share == null ? 0 : r.share, text: r.share == null ? "no attempts" : `${fmtPct(r.share)} of ${r.attempts}`, short: r.share == null ? "" : fmtPct(r.share), muted: r.share == null })),
      label: `Hint dependence: ${fmtPct(M.hints.share)} of ${U.plural(M.hints.attempts, "independent attempt")} used hints overall.`,
      table: ui.table({ caption: "Hint dependence by week", compact: true, columns: [{ key: "week", label: "Week of", rowHeader: true, render: r => U.fmtDate(r.week) }, { key: "attempts", label: "Attempts", num: true }, { key: "hinted", label: "With hints", num: true }, { key: "read", label: "Solution read", num: true }, { key: "mean", label: "Mean hint level", num: true, render: r => (r.mean == null ? "–" : r.mean.toFixed(1)) }], rows }) });
  }
  function paretoChart(par, id = "pareto") {
    if (!par.total) return empty("No defects logged yet", "Each miss you sort into a defect category in a debrief shows up here, most frequent first.");
    const rows = par.rows;
    return bars({ id, title: "Defect Pareto: categories by count, with the cumulative share", horizontal: true,
      bars: rows.map(r => ({ label: r.label, value: r.count, text: `${r.count} · ${fmtPct(r.cumulative)} cumulative` })),
      label: `Defect Pareto: ${rows.slice(0, 3).map(r => `${r.label} ${r.count}`).join(", ")}${rows.length > 3 ? ", and more" : ""}; the top ${Math.min(3, rows.length)} make up ${fmtPct(rows[Math.min(3, rows.length) - 1].cumulative)} of ${par.total}.`,
      table: ui.table({ caption: "Defects by category", compact: true, columns: [{ key: "label", label: "Category", rowHeader: true }, { key: "count", label: "Count", num: true }, { key: "share", label: "Share", num: true, render: r => fmtPct(r.share) }, { key: "cumulative", label: "Cumulative", num: true, render: r => fmtPct(r.cumulative) }], rows }) });
  }
  function mockChart(M) {
    const mk = M.mocks;
    if (!mk.mocks.length) return empty("No scored mock yet", mk.legacy.length ? `${U.plural(mk.legacy.length, "mock")} from the 90-day guide use its own rubric and are listed in the report.` : "Score each mock on the five dimensions (1 to 4) and the trends appear here.");
    return line({ id: "mocks", title: "Mock rubric scores, 1 to 4", xLabels: mk.mocks.map(m => U.fmtShort(m.date)), yMin: 0, yMax: 4, ticks: [0, 1, 2, 3, 4],
      series: mk.dims.map(d => ({ name: d.label, values: d.series.map(p => p.value) })),
      label: `Mock rubric trends over ${U.plural(mk.mocks.length, "mock")}: the latest means ${mk.mocks[mk.mocks.length - 1].mean.toFixed(1)} of 4.`,
      table: ui.table({ caption: "Mock scores", compact: true, columns: [{ key: "date", label: "Date", rowHeader: true, render: r => U.fmtDate(r.date) }].concat(mk.dims.map(d => ({ key: d.id, label: d.label.split(" ")[0], num: true, render: r => (r.scores[d.id] != null ? r.scores[d.id] : "–") })), [{ key: "workingAt", label: "Working at (min)", num: true, render: r => (r.workingAt == null ? "–" : r.workingAt) }]), rows: mk.mocks }) });
  }
  function oaChart(M) {
    const list = M.oas.list.filter(o => o.score != null);
    if (!list.length) return empty("No OA simulation yet", "OA scores (tests passed of the total, with partial credit) appear here.");
    return bars({ id: "oas", title: "OA simulation scores", max: 1, fmt: fmtPct,
      bars: list.map(o => ({ label: U.fmtDate(o.date), axis: U.fmtShort(o.date), value: o.score, text: `${fmtPct(o.score)} (${o.passed} of ${o.total} tests)`, short: fmtPct(o.score) })),
      label: `OA scores: ${list.map(o => `${U.fmtShort(o.date)} ${fmtPct(o.score)}`).join(", ")}.`,
      table: ui.table({ caption: "OA simulations", compact: true, columns: [{ key: "date", label: "Date", rowHeader: true, render: r => U.fmtDate(r.date) }, { key: "format", label: "Format", render: r => r.format || "–" }, { key: "passed", label: "Tests passed", num: true }, { key: "total", label: "Tests", num: true }, { key: "score", label: "Score", num: true, render: r => fmtPct(r.score) }, { key: "minutes", label: "Minutes", num: true, render: r => (r.minutes == null ? "–" : r.minutes) }], rows: list }) });
  }
  function readinessView(M) {
    const r = M.readiness;
    const formula = `readiness = 30% × share of Tier 1–2 patterns mastered
          + 25% × code-retry pass rate at +30 days
          + 20% × share of the last 5 medium attempts
                  solved within 30 minutes without hints
          + 15% × mean mock score / 4 (last 3 mocks)
          + 10% × mean OA score (last 2 OA simulations)`;
    return html`<div class="pg-ready" data-testid="readiness"><div class="pg-ready-ring">${ui.ring(r.value, { size: 96, stroke: 4, label: "Readiness", text: r.value + "%" })}<p class="muted small mb-0">Readiness</p></div>
      <div class="grow pg-ready-body">${ui.codeBlock(formula, "text", { title: "The formula", copy: false, lines: false, wrap: true })}
      ${ui.table({ caption: "Readiness parts", compact: true, columns: [{ key: "label", label: "Part", rowHeader: true }, { key: "weight", label: "Weight", num: true, render: p => Math.round(100 * p.weight) + "%" }, { key: "value", label: "Value", num: true, render: p => fmtPct(p.value) }, { key: "points", label: "Points", num: true, render: p => p.points.toFixed(1) }, { key: "detail", label: "From", render: p => p.detail }], rows: r.parts })}
      <p class="muted small mb-0">Missing data counts as 0, so readiness starts low and rises only with evidence. It is a guide for the readiness review in M28, not a promise.</p></div></div>`;
  }
  function completionView(M) {
    const mp = M.modules;
    const done = mp.reduce((a, m) => a + m.done, 0), total = mp.reduce((a, m) => a + m.total, 0);
    return html`${ui.progressBar(U.pct(done, total), { label: "Course completion", size: "lg", showValue: true, meta: "Module sessions done", valueText: `${done} of ${total}` })}
      <div class="pg-mods mt-3" data-testid="module-progress">${ui.table({ caption: "Completion per module", compact: true, maxHeight: "380px", columns: [
        { key: "m", label: "Module", rowHeader: true, render: m => html`<a href="#/learn/${m.id}">M${m.num} ${m.title}</a>` }, { key: "phase", label: "Phase", num: true },
        { key: "done", label: "Done", num: true, render: m => `${m.done} of ${m.total}` }, { key: "bar", label: "Progress", render: m => ui.progressBar(U.pct(m.done, m.total), { size: "sm", label: `M${m.num}`, valueText: `${U.pct(m.done, m.total)}%` }) }], rows: mp })}</div>`;
  }
  function masteryView(M) {
    const ms = M.mastery, counts = {};
    for (const p of M.patterns) if (p.tier >= 1) counts[p.status] = (counts[p.status] || 0) + 1;
    return html`<div class="stats">
      ${ui.stat({ label: "Quiz accuracy", icon: "practice", value: ms.quiz.accuracy == null ? "–" : fmtPct(ms.quiz.accuracy), sub: ms.quiz.quizzes ? `Latest try of ${U.plural(ms.quiz.quizzes, "quiz", "quizzes")}` : "No quiz taken yet" })}
      ${ui.stat({ label: "Flashcard recall", icon: "check", value: ms.cards.recall == null ? "–" : fmtPct(ms.cards.recall), sub: ms.cards.total ? `1 − lapses ÷ reviews over ${U.plural(ms.cards.total, "card")}` : "No cards yet" })}
      ${ui.stat({ label: "Pattern ladder", icon: "atlas", value: counts.mastered || 0, unit: "mastered", sub: `${counts.retained || 0} retained · ${counts.practised || 0} practised · ${counts.learned || 0} learned` })}
    </div>${ms.cards.total ? html`<p class="small muted mt-2">Cards by Leitner box (1, 3, 7, 16, 35 days): ${ms.cards.boxes.map((n, i) => `box ${i}: ${n}`).join(" · ")}.</p>` : ""}<p class="small mt-2"><a href="#/atlas">Open the Pattern atlas</a> for every pattern's status.</p>`;
  }
  function minutesView(M) {
    const mm = M.minutes;
    return html`<div class="stats mb-3">${ui.stat({ label: "Hours logged", icon: "clock", value: (mm.total / 60).toFixed(1), unit: "h", sub: U.formatMinutes(mm.total) })}${ui.stat({ label: "This week", icon: "calendar", value: U.formatMinutes(mm.week) })}${ui.stat({ label: "Today", icon: "today", value: U.formatMinutes(mm.today) })}</div>
      ${bars({ id: "minutes", title: "Minutes logged per week, last 12 weeks", bars: mm.byWeek.map(w => ({ label: `Week of ${U.fmtShort(w.week)}`, axis: U.fmtShort(w.week), value: w.minutes, text: U.formatMinutes(w.minutes) })), label: `Minutes per week: ${U.formatMinutes(mm.byWeek.reduce((a, w) => a + w.minutes, 0))} in the last 12 weeks, ${U.formatMinutes(mm.week)} this week.`,
        table: ui.table({ caption: "Minutes per week", compact: true, columns: [{ key: "week", label: "Week of", rowHeader: true, render: w => U.fmtDate(w.week) }, { key: "minutes", label: "Minutes", num: true }], rows: mm.byWeek }) })}`;
  }
  function heatmapView(M, today) {
    const cols = M.heatmap;
    const cells = cols.flatMap(c => c.days.map(d => ui.heat(d.level, `${U.fmtDate(d.date)}: ${d.future ? "not yet" : d.minutes ? U.formatMinutes(d.minutes) : d.active ? "active, no minutes logged" : "no activity"}`, { today: d.date === today })));
    const rows = cols.map(c => Object.assign({ week: c.start }, Object.fromEntries(c.days.map((d, i) => [U.DAY_KEYS[i], d.future ? "" : d.minutes]))));
    return html`<div class="pg-heat" data-testid="heatmap"><div class="pg-heat-days" aria-hidden="true"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span>Sun</span></div><div class="heat-grid" role="group" aria-label="Activity, 12 weeks, one column per week">${cells}</div></div>
      <p class="small muted mt-2 cluster">${ui.heatLegend()} <span>Less than 30, 30, 60 and 90 or more minutes a day.</span></p>
      ${tableToggle("heat", ui.table({ caption: "Minutes per day, 12 weeks", compact: true, columns: [{ key: "week", label: "Week of", rowHeader: true, render: r => U.fmtShort(r.week) }].concat(U.DAY_KEYS.map(k => ({ key: k, label: U.DAY_NAMES[k].slice(0, 3), num: true }))), rows }))}`;
  }
  function weakestView(M) {
    const w = M.weakest;
    if (!w.length) return html`<p class="muted">No weak pattern yet: they appear once attempts and retries show misses.</p>`;
    return html`<ul class="list-plain pg-weak" role="list" data-testid="weakest">${w.map(r => {
      const lesson = DSA.course.sessions().find(s => s.kind === "lesson" && s.pattern === r.pattern);
      return html`<li class="pg-weak-row"><div class="grow"><a href="#/atlas/${r.pattern}" class="strong">${r.name}</a> <span class="muted small">Tier ${r.tier}</span>
        <p class="small muted mb-0">${U.plural(r.attempts, "attempt")}: ${r.fails} failed or read, ${r.hinted} with hints${r.retryFail ? `, ${U.plural(r.retryFail, "failed retry", "failed retries")}` : ""}${r.topDefect ? ` · most common defect: ${DSA.metrics.defectLabel(r.topDefect)}` : ""}</p></div>
        <span class="cluster"><a class="btn btn-secondary btn-sm" href="#/problems?pattern=${r.pattern}&status=new">${ui.icon("problems")}Fresh problems</a>${lesson ? html`<a class="btn btn-ghost btn-sm" href="#/learn/${lesson.module}/${lesson.id}">${ui.icon("learn")}Lesson ${lesson.num}</a>` : ""}</span></li>`;
    })}</ul>`;
  }
  function recordSummary(M) {
    const rec = M.record;
    return html`<ul class="list-plain pg-checks" role="list">${rec.checks.map(c => html`<li>${c.ok ? ui.icon("check-circle", { label: "Met" }) : ui.icon("x-circle", { label: "Not met yet" })}<span>${c.label} <span class="muted small">(${c.detail})</span></span></li>`)}</ul>
      <p class="btn-row"><a class="btn btn-primary" href="#/progress/report" data-testid="open-report">${ui.icon("print")}Open the one-page report</a></p>`;
  }

  function collect() {
    const d = DSA.store.data, C = DSA.C, t = U.todayISO(), MP = DSA.metrics.pure;
    return {
      retention: MP.retention(d), tts: MP.timeToSolve(d, C), hints: MP.hintDependence(d, t, 12), pareto: MP.pareto(d, C), mocks: MP.mocks(d, C), oas: MP.oas(d),
      readiness: MP.readiness(d, C, t), patterns: MP.patternStatus(d, C, t), modules: DSA.plan.moduleProgress(), mastery: MP.mastery(d), minutes: MP.minutes(d, t, 12),
      heatmap: MP.heatmap(d, t, 12), weakest: MP.weakest(d, C, { limit: 5 }), record: MP.record(d, C, t), today: t
    };
  }
  const SECTIONS = [["pg-tts", "Time to solve"], ["pg-ret", "Retention by delay"], ["pg-hints", "Hint dependence"], ["pg-defects", "Defects"], ["pg-mocks", "Mocks"], ["pg-oas", "OA scores"], ["pg-ready", "Readiness"], ["pg-done", "Completion"], ["pg-mastery", "Mastery"], ["pg-minutes", "Hours logged"], ["pg-heat", "Activity"], ["pg-weak", "Weakest areas"], ["pg-record", "Interview record"]];

  function render(root, args, ctx) {
    const M = collect();
    const sec = (id, title, body, lead) => html`<section class="section card pg-sec" id="${id}" aria-labelledby="${id}-h"><h2 id="${id}-h" class="h-md">${title}</h2>${lead ? html`<p class="muted small">${lead}</p>` : ""}${body}</section>`;
    root.innerHTML = String(html`<div class="pg" data-testid="progress-page">
      ${ui.pageHead({ title: "Progress", lead: "What you can still do later, first. Every chart has a data table." })}
      ${headline(M)}
      <div class="pg-grid">
        ${sec("pg-tts", "Time to solve mediums", ttsChart(M), "Independent solves of medium problems. The aim is an unseen familiar-pattern medium in 25–30 minutes.")}
        ${sec("pg-ret", "Retention by delay", retentionTable(M), "Pass rate of completed retries, grouped by how long after the attempt they came.")}
        ${sec("pg-hints", "Hint dependence over time", hintChart(M))}
        ${sec("pg-defects", "Defect Pareto", paretoChart(M.pareto), html`A few categories cause most misses. Drill them: <a href="#/practice">tracing and find-the-bug drills</a>, and the <a href="#/log">attempt log</a>.`)}
        ${sec("pg-mocks", "Mock rubric trends", mockChart(M))}
        ${sec("pg-oas", "OA scores", oaChart(M))}
        ${sec("pg-ready", "Readiness", readinessView(M))}
        ${sec("pg-done", "Completion", completionView(M))}
        ${sec("pg-mastery", "Mastery", masteryView(M))}
        ${sec("pg-minutes", "Hours logged", minutesView(M))}
        ${sec("pg-heat", "Activity, last 12 weeks", heatmapView(M, M.today))}
        ${sec("pg-weak", "Weakest areas", weakestView(M), "Patterns with the most misses per attempt, with links to fix them.")}
        ${sec("pg-record", "Interview performance record (P4)", recordSummary(M), "OA scores, mock rubric scores and times, contest ratings and retention, on one printable page.")}
      </div></div>`);
    DSA.shell.setToc(SECTIONS.map(([id, label]) => ({ id, label })), { title: "On this page" });
    wire(root, ctx.signal);
  }

  // ================================================================ #/progress/report (P4)
  function reportBody(M, d) {
    const rec = M.record;
    const mocks = rec.mocks.all, oas = rec.oas.list, ret = rec.retention;
    const dims = rec.mocks.dims;
    return html`<header class="rp-head"><h1 class="page-title" tabindex="-1">Interview performance record</h1><p class="lead">${d.profile.name || "Purvam"} · DSA Mastery in Java · ${U.fmtDate(M.today, { long: true })}</p></header>
      <div class="rp-grid">
        <section aria-labelledby="rp-ready"><h2 id="rp-ready" class="h-sm">Readiness</h2><p class="rp-big">${rec.readiness.value}%</p><p class="small">${rec.readiness.parts.map(p => `${p.label}: ${fmtPct(p.value)}`).join(" · ")}</p></section>
        <section aria-labelledby="rp-ret"><h2 id="rp-ret" class="h-sm">Retention</h2><p class="small mb-0">Idea retries at +14 days: <b>${ret.idea.total ? fmtPct(ret.idea.rate) : "–"}</b> (${ret.idea.pass} of ${ret.idea.total})<br>Code retries at +30 days: <b>${ret.code.total ? fmtPct(ret.code.rate) : "–"}</b> (${ret.code.pass} of ${ret.code.total})<br>All retries: ${ret.all.total ? fmtPct(ret.all.rate) : "–"} (${ret.all.pass} of ${ret.all.total})</p></section>
        <section aria-labelledby="rp-checks"><h2 id="rp-checks" class="h-sm">Acceptance checks</h2><ul class="list-plain small">${rec.checks.map(c => html`<li>${c.ok ? "✓" : "✗"} ${c.label} (${c.detail})</li>`)}</ul></section>
      </div>
      <section aria-labelledby="rp-mocks"><h2 id="rp-mocks" class="h-sm">Mock interviews (${mocks.length})</h2>${mocks.length ? ui.table({ caption: "Mock interviews", compact: true, columns: [{ key: "date", label: "Date", rowHeader: true, render: r => U.fmtDate(r.date, { noWeekday: true }) }, { key: "format", label: "Format", render: r => (r.legacy ? "90-day guide" : r.format || "–") }].concat(dims.map(dm => ({ key: dm.id, label: dm.label.split(" ")[0], num: true, render: r => (r.legacy ? "" : r.scores[dm.id] != null ? r.scores[dm.id] : "–") })), [{ key: "mean", label: "Mean", num: true, render: r => (r.mean == null ? "–" : r.mean.toFixed(1)) }, { key: "workingAt", label: "Working at", num: true, render: r => (r.workingAt == null ? "–" : r.workingAt + " min") }]), rows: mocks }) : html`<p class="small muted">None logged yet.</p>`}</section>
      <section aria-labelledby="rp-oas"><h2 id="rp-oas" class="h-sm">OA simulations (${oas.length})</h2>${oas.length ? ui.table({ caption: "OA simulations", compact: true, columns: [{ key: "date", label: "Date", rowHeader: true, render: r => U.fmtDate(r.date, { noWeekday: true }) }, { key: "format", label: "Format", render: r => r.format || "–" }, { key: "problems", label: "Tasks", num: true }, { key: "score", label: "Score", num: true, render: r => (r.score == null ? "–" : `${fmtPct(r.score)} (${r.passed}/${r.total})`) }, { key: "minutes", label: "Minutes", num: true, render: r => (r.minutes == null ? "–" : r.minutes) }], rows: oas }) : html`<p class="small muted">None logged yet.</p>`}</section>
      <section aria-labelledby="rp-con"><h2 id="rp-con" class="h-sm">Contests (${rec.contests.length})</h2>${rec.contests.length ? ui.table({ caption: "Contests", compact: true, columns: [{ key: "date", label: "Date", rowHeader: true, render: r => U.fmtDate(r.date, { noWeekday: true }) }, { key: "site", label: "Site" }, { key: "name", label: "Contest" }, { key: "rank", label: "Rank", num: true }, { key: "rating", label: "Rating", num: true }], rows: rec.contests }) : html`<p class="small muted">Optional: log contest results from Phase 2 in the attempt log.</p>`}</section>`;
  }
  function standalone(M, d) {
    const css = "body{font:14px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#16161d;margin:24px;max-width:900px}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:16px 0 6px}table{border-collapse:collapse;width:100%;font-size:12.5px}th,td{border-bottom:1px solid #ddd;padding:4px 6px;text-align:left}td.num,th.num{text-align:right}.sr-only{position:absolute;left:-9999px}.rp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.rp-big{font-size:28px;font-weight:700;margin:0}.lead{color:#5b5b6b;margin:0}.muted{color:#5b5b6b}ul{padding-left:0;list-style:none}@page{size:A4;margin:14mm}";
    return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Interview performance record</title><style>${css}</style></head><body>${String(reportBody(M, d)).replace(/<div class="table-wrap"[^>]*>/g, "<div>")}</body></html>`;
  }
  function report(root, args, ctx) {
    const M = collect(), d = DSA.store.data;
    root.innerHTML = String(html`<div class="rp" data-testid="report-page">
      <nav class="crumbs no-print" aria-label="Breadcrumb"><ol><li><a href="#/progress">Progress</a></li><li><span aria-current="page">Interview performance record</span></li></ol></nav>
      <div class="btn-row no-print rp-actions"><button type="button" class="btn btn-primary" data-act="print" data-testid="report-print">${ui.icon("print")}Print the report</button><button type="button" class="btn btn-secondary" data-act="download" data-testid="report-download">${ui.icon("download")}Download (.html)</button></div>
      <article class="rp-page card">${reportBody(M, d)}</article></div>`);
    U.on(root, "click", "[data-act]", (e, b) => {
      if (b.dataset.act === "print") window.print();
      else { U.download(`interview-record-${M.today}.html`, standalone(M, d), "text/html;charset=utf-8"); ui.toast("The report was downloaded.", "ok"); }
    }, { signal: ctx.signal });
  }

  DSA.router.register("progress", render, { title: "Progress", nav: "progress" });
  DSA.router.register("progress/report", report, { title: "Interview performance record", nav: "progress" });
})();
