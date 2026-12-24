/* complexity.js · the "Complexity explorer" family: a constraints-to-complexity calculator (the
 * operation count of each complexity class for one n, against a budget of about 10^8 simple
 * operations per second, which is a rule of thumb) and a growth chart that compares the counts
 * of O(log n) to O(2^n) as n grows, next to recorded Java timings of O(n), O(n log n) and
 * O(n^2) solutions of one problem.
 *
 * The timings come from practice/widgets/complexity/Bench.java (warm-up, then the median of 7
 * runs), saved in practice/widgets/complexity/timings.json; the build puts that file in
 * COURSE.files, and the engine reads it when it runs (DSA.C.files). Without it the chart says so.
 * Each engine records the steps of the Java method in practice/widgets/complexity/<engine>.java
 * (tools/verify-widgets.mjs checks that they match). Counts too big for a double are recorded
 * as the text "Infinity", as Java's Steps recorder prints them. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const W = G.DSA && G.DSA.widgets;
  if (!W || !W.engine) return;                      // the framework did not load
  const { ask } = W;
  const { esc, num, rich } = W._h;
  const TIMINGS = "practice/widgets/complexity/timings.json";
  const BUDGET = 1e8;

  /** The recorded timings (COURSE.files, read at run time) or null when the build has none. */
  function recorded() {
    const C = G.DSA && G.DSA.C;
    const text = C && C.files && C.files[TIMINGS];
    if (!text) return null;
    try { const t = JSON.parse(text); return t && Array.isArray(t.solutions) ? t : null; } catch (e) { return null; }
  }
  W.complexityTimings = recorded;

  // ------------------------------------------------------------ numbers in words and markup
  const rec = x => (Number.isFinite(x) ? x : "Infinity");              // what Steps.java records
  const group = x => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  function parts(x) {
    let e = Math.floor(Math.log10(x));
    let m = Math.round((x / Math.pow(10, e)) * 10) / 10;
    if (m >= 10) { m = 1; e++; }
    return { m, e };
  }
  /** A count as plain text: 1,700,000 below 10^7, else 1.7 × 10^10; Infinity by name. */
  function big(x) {
    if (x === "Infinity" || x === Infinity) return "Infinity (more than about 1.8 × 10^308)";
    if (x < 1e7) return Number.isInteger(x) ? group(x) : num(Math.round(x * 10) / 10);
    const { m, e } = parts(x);
    return m === 1 ? `10^${e}` : `${m} × 10^${e}`;
  }
  /** The same with <sup> for the drawing. */
  function bigHTML(x) {
    if (x === "Infinity" || x === Infinity) return "Infinity";
    if (x < 1e7) return esc(Number.isInteger(x) ? group(x) : num(Math.round(x * 10) / 10));
    const { m, e } = parts(x);
    return `${m === 1 ? "" : m + " × "}10<sup>${e}</sup>`;
  }
  const log10 = x => (x === "Infinity" ? Infinity : x <= 1 ? 0 : Math.log10(x));
  /** A recorded time in ms as words with a sensible unit. */
  function dur(ms) {
    if (ms == null) return "not run";
    if (ms < 0.001) return `${+(ms * 1e6).toPrecision(2)} ns`;
    if (ms < 1) return `${+(ms * 1000).toPrecision(3)} \u03bcs`;
    if (ms < 1000) return `${+ms.toPrecision(3)} ms`;
    return `${+(ms / 1000).toPrecision(3)} s`;
  }
  /** Seconds for a count at the budget, in words. */
  function secs(x) {
    if (x === "Infinity" || !Number.isFinite(x)) return "longer than the age of the universe";
    const s = x / BUDGET;
    if (s < 0.001) return "well under a millisecond";
    if (s < 1) return `about ${+s.toPrecision(2)} s`;
    if (s < 120) return `about ${Math.round(s)} s`;
    if (s < 7200) return `about ${Math.round(s / 60)} minutes`;
    if (s < 172800) return `about ${Math.round(s / 3600)} hours`;
    if (s < 3.15e9) return `about ${big(Math.round(s / 86400))} days`;
    return `about ${big(Math.round(s / 3.15e7))} years`;
  }

  // ------------------------------------------------------------ drawings
  /** Horizontal bars on a log scale from 10^0 to 10^20, with the budget line at 10^8. */
  function bars(v) {
    const pct = x => Math.min(100, (log10(x) / 20) * 100);
    const items = v.rows.map(r => {
      const pending = r.ops == null;
      const fits = !pending && r.ops !== "Infinity" && r.ops <= BUDGET;
      const off = !pending && (r.ops === "Infinity" || r.ops > 1e20);
      const cls = pending ? "is-pending" : fits ? "is-fit" : "is-slow";
      return `<li class="cx-bar ${cls}${r.current ? " is-current" : ""}"><span class="cx-name">${esc(r.name)}</span><span class="cx-track"><span class="cx-fill${fits ? "" : " shade-hatch"}" style="width:${pending ? 0 : pct(r.ops).toFixed(1)}%"></span><span class="cx-budget" style="left:40%"></span></span><span class="cx-val">${pending ? "?" : `${bigHTML(r.ops)}${off ? " (off the scale)" : ""} <b>${fits ? "fits" : "too slow"}</b>`}</span></li>`;
    }).join("");
    const axis = `<li class="cx-bar cx-axis"><span class="cx-name">count</span><span class="cx-track"><span style="left:0%">1</span><span style="left:25%" class="is-minor">10<sup>5</sup></span><span style="left:40%" class="is-budget">10<sup>8</sup></span><span style="left:75%" class="is-minor">10<sup>15</sup></span><span style="left:100%">10<sup>20</sup></span></span><span class="cx-val"></span></li>`;
    return `<div class="cx-chart"><p class="wg-strip-name">${esc(v.title)} <span class="wg-strip-cap">${rich(v.caption || "")}</span></p><ol class="cx-bars">${axis}${items}</ol><p class="wg-strip-legend">Bar length: the number of digits of the count (a log scale). The dashed line is the budget, 10<sup>8</sup> operations, about one second. Solid bars fit; hatched bars do not.</p></div>`;
  }
  const SERIES = [
    { key: "logn", label: "log n", dash: "2 4" },
    { key: "linear", label: "n", dash: "" },
    { key: "nlogn", label: "n log n", dash: "8 4" },
    { key: "quadratic", label: "n^2", dash: "12 4 3 4" },
    { key: "exponential", label: "2^n", dash: "3 3" }
  ];
  /** A log-log line chart of the counts for the n values seen so far. */
  function lineChart(v) {
    const W_ = 640, H = 300, L = 56, R = 70, T = 16, B = 40;
    const xs = v.ns.map((_, i) => L + (i * (W_ - L - R)) / Math.max(1, v.ns.length - 1));
    const y = x => { const l = Math.min(20, log10(x)); return T + (1 - l / 20) * (H - T - B); };
    let g = "";
    const pow = e => `10<tspan class="cx-sup" dy="-6">${e}</tspan>`;
    for (const e of [0, 5, 10, 15, 20]) g += `<line class="cx-grid" x1="${L}" x2="${W_ - R}" y1="${y(Math.pow(10, e)).toFixed(1)}" y2="${y(Math.pow(10, e)).toFixed(1)}"/><text class="cx-tick" x="${L - 8}" y="${(y(Math.pow(10, e)) + 4).toFixed(1)}" text-anchor="end">${e ? pow(e) : "1"}</text>`;
    g += `<line class="cx-budget-line" x1="${L}" x2="${W_ - R}" y1="${y(BUDGET).toFixed(1)}" y2="${y(BUDGET).toFixed(1)}"/><text class="cx-tick is-budget" x="${L + 6}" y="${(y(BUDGET) - 6).toFixed(1)}">${pow(8)}<tspan dy="6"> operations: about 1 s</tspan></text>`;
    v.ns.forEach((n, i) => { g += `<text class="cx-tick" x="${xs[i].toFixed(1)}" y="${H - B + 18}" text-anchor="middle">${n >= 1e3 ? pow(Math.round(Math.log10(n))) : n}</text>`; });
    g += `<text class="cx-axis" x="${((L + W_ - R) / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">n</text>`;
    if (v.at >= 0) g += `<line class="cx-now" x1="${xs[v.at].toFixed(1)}" x2="${xs[v.at].toFixed(1)}" y1="${T}" y2="${H - B}"/>`;
    const ends = [];
    for (const s of SERIES) {
      const pts = [];
      for (let i = 0; i <= v.at; i++) {
        const c = v.rows[i] && v.rows[i][s.key];
        if (c == null) continue;
        pts.push([xs[i], y(c), c === "Infinity" || c > 1e20]);
      }
      if (!pts.length) continue;
      g += `<polyline class="cx-line" points="${pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ")}"${s.dash ? ` stroke-dasharray="${s.dash}"` : ""}/>`;
      for (const p of pts) g += p[2] ? `<path class="cx-off" d="M${(p[0] - 5).toFixed(1)},${(p[1] + 6).toFixed(1)} L${p[0].toFixed(1)},${(p[1] - 3).toFixed(1)} L${(p[0] + 5).toFixed(1)},${(p[1] + 6).toFixed(1)}"/>` : `<circle class="cx-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5"/>`;
      const last = pts[pts.length - 1];
      const lab = s.label.replace(/\^(\w+)$/, (m, e) => `<tspan class="cx-sup" dy="-6">${esc(e)}</tspan><tspan dy="6"> </tspan>`);
      const body = s.label.includes("^") ? lab.replace(/^(\w+)/, m => esc(m)) : esc(s.label);
      if (last[2]) g += `<text class="cx-label" x="${(last[0] - 10).toFixed(1)}" y="${(last[1] + 20).toFixed(1)}" text-anchor="end">${body}is off the chart</text>`;
      else ends.push({ x: last[0] + 7, y: last[1] + 4, body });
    }
    // end labels: keep 14 units between neighbours, bottom first, so close lines stay readable
    ends.sort((a, b) => b.y - a.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y > ends[i - 1].y - 14) ends[i].y = ends[i - 1].y - 14;
    for (const e of ends) g += `<text class="cx-label" x="${e.x.toFixed(1)}" y="${e.y.toFixed(1)}">${e.body}</text>`;
    return `<div class="cx-chart"><p class="wg-strip-name">${esc(v.title)} <span class="wg-strip-cap">${rich(v.caption || "")}</span></p><div class="wg-scroll" data-wg-scroll="growth chart"><div class="cx-svg"><svg viewBox="0 0 ${W_} ${H}" width="100%" aria-hidden="true" focusable="false">${g}</svg></div></div><p class="wg-strip-legend">Both axes are logarithmic: each grid line is 10<sup>5</sup> times the one below. Each class has its own dash pattern and a label at its last point; counts above 10<sup>20</sup> are drawn as an arrow at the top.</p></div>`;
  }

  W.renderer("complexity", {
    render(step, ctx) {
      const v = step.view || {};
      const chart = v.bars ? bars(v.bars) : v.lines ? lineChart(v.lines) : "";
      const tables = (v.tables || []).map(t => `<div class="wg-scroll cx-tscroll" data-wg-scroll="${esc(String(t.caption || "table").split(/[:.;]/)[0].slice(0, 48))}">${W.parts.table(t)}</div>`).join("");
      return `<div class="cx">${chart}${W.parts.view({ facts: v.facts }, ctx)}${tables}${W.parts.view({ callout: v.callout }, ctx)}</div>`;
    },
    describe(step) {
      const v = step.view || {};
      const out = [];
      if (v.bars) out.push(`${v.bars.title}: ` + v.bars.rows.map(r => `${r.name} ${r.ops == null ? "not counted yet" : `${big(r.ops)}, ${r.ops !== "Infinity" && r.ops <= BUDGET ? "fits" : "too slow"}`}`).join("; "));
      if (v.lines) out.push(`${v.lines.title}: ` + v.lines.rows.slice(0, v.lines.at + 1).map((r, i) => `n = ${big(v.lines.ns[i])}: ` + SERIES.map(s => `${s.label} ${big(r[s.key])}`).join(", ")).join("; "));
      const rest = W.parts.describe({ facts: v.facts, callout: v.callout });
      if (rest && rest !== ".") out.push(rest.replace(/\.$/, ""));
      for (const t of v.tables || []) out.push(W.parts.describe({ table: t }).replace(/\.$/, ""));
      return out.join(". ").replace(/\^/g, " to the power ") + ".";
    }
  });

  // ================================================================ calculator
  const CLASSES = ["O(log n)", "O(sqrt n)", "O(n)", "O(n log n)", "O(n^2)", "O(n^3)", "O(2^n)", "O(n!)"];
  const FORMULA = { "O(log n)": "the halvings from n down to 1", "O(sqrt n)": "the square root of n", "O(n)": "n", "O(n log n)": "n × log n", "O(n^2)": "n × n", "O(n^3)": "n × n × n", "O(2^n)": "2 to the power n", "O(n!)": "n × (n - 1) × … × 1" };
  const log2 = n => { let h = 0; for (let m = n; m > 1; m /= 2) h++; return h; };
  function operations(c, n) {
    const log = log2(n);
    switch (c) {
      case "O(log n)": return log;
      case "O(sqrt n)": return Math.sqrt(n);
      case "O(n)": return n;
      case "O(n log n)": return n * log;
      case "O(n^2)": return n * n;
      case "O(n^3)": return n * n * n;
      case "O(2^n)": return Math.pow(2, n);
      default: { let f = 1; for (let k = 2; k <= n && f < Infinity; k++) f *= k; return f; }
    }
  }
  W.engine("complexity", "calculator", {
    title: "From constraints to a target complexity",
    code: `static final String[] CLASSES = {"O(log n)", "O(sqrt n)", "O(n)", "O(n log n)", "O(n^2)", "O(n^3)", "O(2^n)", "O(n!)"};

static String calculator(double n) {
    double budget = 1e8;
    String target = "none";
    for (String complexity : CLASSES) {
        double ops = operations(complexity, n);
        boolean fits = ops <= budget;
        if (fits) {
            target = complexity;
        }
    }
    return target;
}

static double operations(String complexity, double n) {
    double log = log2(n);
    return switch (complexity) {
        case "O(log n)" -> log;
        case "O(sqrt n)" -> Math.sqrt(n);
        case "O(n)" -> n;
        case "O(n log n)" -> n * log;
        case "O(n^2)" -> n * n;
        case "O(n^3)" -> n * n * n;
        case "O(2^n)" -> Math.pow(2, n);
        default -> factorial(n);
    };
}

static double log2(double n) {
    int halvings = 0;
    for (double m = n; m > 1; m /= 2) {
        halvings++;
    }
    return halvings;
}

static double factorial(double n) {
    double f = 1;
    for (int k = 2; k <= n && f < Double.POSITIVE_INFINITY; k++) {
        f *= k;
    }
    return f;
}`,
    example: { n: 100000 },
    limits: { abs: 1e18 },
    validate: input => (Number.isInteger(input.n) && input.n >= 1 && input.n <= 1e18 ? null : { field: "n", message: "n must be a whole number from 1 to 10^18 (1000000000000000000), the size of the input." }),
    run(input, S) {
      const n = input.n;
      const counted = [];
      let target = "none", cur = -1;
      const view = callout => ({
        bars: { title: `n = ${big(n)}`, caption: "the operation count of each class", rows: CLASSES.map((c, i) => ({ name: c, ops: i < counted.length ? counted[i] : null, current: i === cur })) },
        facts: [["budget", "about 10^8 simple operations per second"], ["most expensive class that fits so far", target]],
        callout
      });
      const budget = 1e8;
      S.set({ invariant: "Each class is counted for this n and compared with the budget of about 10^8 simple operations, roughly one second for a judge or an interview whiteboard estimate. target is the last class in this list (ordered from slowest-growing to fastest-growing) that still fits. This is a rule of thumb: real speed depends on what each operation does, on memory access and on the machine." });
      S.step("Set the budget", "String target = \"none\";", { n, budget, target }, {
        note: `n = ${big(n)}. The budget: about 10^8 simple operations per second. Treat it as a rule of thumb, not a law.`,
        view: view({ tone: "info", title: "Rule of thumb.", text: "About 10^8 simple operations (an addition, a comparison, an array read) per second in Java on a judge. A HashMap lookup or a cache miss costs many of them." })
      });
      const opts = ["at most 10^6: fits easily", "10^6 to 10^8: fits", "10^8 to 10^10: too slow", "more than 10^10: far too slow"];
      const bucket = x => (x === "Infinity" ? 3 : x <= 1e6 ? 0 : x <= 1e8 ? 1 : x <= 1e10 ? 2 : 3);
      CLASSES.forEach((c, i) => {
        const raw = operations(c, n);
        const ops = rec(raw);
        const fits = raw <= budget;
        cur = i;
        counted.push(ops);
        if (fits) target = c;
        S.step("Count the operations of each class", fits ? "target = complexity;" : "if (fits) {", { complexity: c, ops, fits, target }, {
          ask: ask.choice(`n = ${big(n)}. About how many operations does an ${c} solution take?`, opts, opts[bucket(ops)], `${c} means ${FORMULA[c]}: ${big(ops)}.`),
          note: `${c}: ${big(ops)} operations, ${secs(ops)} at 10^8 a second: ${fits ? "it fits" : "too slow"}.${c === "O(2^n)" && ops === "Infinity" ? " 2^n is too big even for a double, so Math.pow returns Infinity." : ""}`,
          view: view()
        });
      });
      cur = -1;
      S.step("Pick the target complexity", "return target;", { target }, {
        ask: ask.choice(`For n = ${big(n)}, which is the most expensive class that still fits in about 10^8 operations?`, CLASSES, target, `${target} is the last class in the list whose count is at most 10^8.`),
        note: `For n = ${big(n)}, aim for ${target} or better. The usual table: n <= 10: O(n!); n <= 20: O(2^n); n <= 500: O(n^3); n <= 10^4: O(n^2); n <= 10^6: O(n log n); larger: O(n), O(log n) or a formula.`,
        view: view({ tone: "ok", title: "Target:", text: `${target} or faster for n = ${big(n)}.` })
      });
    }
  });

  // ================================================================ growth with recorded timings
  const NS = [10, 100, 1000, 10000, 100000, 1000000];
  W.engine("complexity", "growth", {
    title: "How the counts grow, with recorded Java timings",
    code: `static void growth() {
    for (int n = 10; n <= 1_000_000; n *= 10) {
        int logn = log2(n);
        long linear = n;
        long nlogn = (long) n * logn;
        long quadratic = (long) n * n;
        double exponential = Math.pow(2, n);
    }
}

static int log2(int n) {
    int halvings = 0;
    for (double m = n; m > 1; m /= 2) {
        halvings++;
    }
    return halvings;
}`,
    example: {},
    validate: input => (Object.keys(input).length ? "This visualiser takes no input: write { }." : null),
    run(input, S) {
      const t = recorded();
      const rows = [];
      let at = -1;
      const timeOf = (k, n) => {
        if (!t) return undefined;
        const sol = t.solutions[k];
        const x = sol && (sol.times || []).find(e => e.n === n);
        return x ? x.ms : undefined;
      };
      const timingTable = () => {
        if (!t) return { caption: "Recorded Java timings: not in this build (practice/widgets/complexity/timings.json)", head: ["n", "time"], rows: [], emptyText: "no recorded timings" };
        const shown = NS.slice(0, at + 1).filter(n => t.solutions.some(s => (s.times || []).some(e => e.n === n)));
        return {
          caption: `Recorded on ${String(t.machine).replace(/(Linux|Mac OS X|Windows)[^,]*$/, "$1")}, Java ${String(t.java).split(" ")[0]}: your laptop will differ.`,
          head: ["n"].concat(t.solutions.map(s => `${s.complexity}: ${s.name}`)),
          rows: shown.map(n => [big(n)].concat(t.solutions.map((s, k) => {
            const ms = timeOf(k, n), prev = NS.indexOf(n) > 0 ? timeOf(k, NS[NS.indexOf(n) - 1]) : undefined;
            if (ms === undefined) return "-";
            if (ms === null) return "not run";
            return dur(ms) + (prev ? ` (×${+(ms / prev).toPrecision(2)})` : "");
          }))),
          marks: shown.length ? { [shown.length - 1]: { text: "now", tone: "accent" } } : {}
        };
      };
      const view = () => ({
        lines: { title: "operation counts", caption: "for the n values so far", ns: NS, rows, at },
        tables: [
          { caption: "operation counts", head: ["n", "log n", "n", "n log n", "n^2", "2^n"], rows: rows.map((r, i) => [big(NS[i]), big(r.logn), big(r.linear), big(r.nlogn), big(r.quadratic), r.exponential === "Infinity" ? "Infinity" : big(r.exponential)]), emptyText: "nothing counted yet" },
          timingTable()
        ],
        callout: t ? { tone: "info", title: "What was timed:", text: `${t.task}, three ways; ${t.method}. The O(n^2) solution was not run at n = 10^6. Source: ${t.bench}.` } : { tone: "warn", title: "No recorded timings:", text: "this build does not include practice/widgets/complexity/timings.json." }
      });
      const quote = (k, a, b) => {
        const x = timeOf(k, a), y = timeOf(k, b);
        if (x == null || y == null) return "";
        return ` Recorded: the ${t.solutions[k].complexity} solution took ${dur(x)} at n = ${big(a)} and ${dur(y)} at n = ${big(b)}, ${+(y / x).toPrecision(2)} times longer.`;
      };
      S.set({ invariant: "Each step multiplies n by 10. Then n grows 10 times, n log n a little more than 10 times (log n grows by about 3.3), n^2 100 times, and 2^n is squared again and again: it passes every budget almost at once. The recorded times of the three real solutions follow the same factors once n is large enough for the constant costs to stop mattering." });
      S.step("Grow n ten times at a time", "for (int n = 10; n <= 1_000_000; n *= 10) {", {}, {
        note: `n will go 10, 100, …, 10^6. log n counts the halvings from n down to 1 (rounded up). ${t ? "The table below the chart shows recorded Java times for three real solutions of the maximum subarray sum." : "This build has no recorded timings."}`,
        view: view()
      });
      const opts = ["exactly 10 times", "a little more than 10 times", "100 times", "far more than 1,000 times"];
      const asks = [
        () => ask.number("At n = 10, how many steps does an O(n^2) solution take?", 100, "10 × 10 = 100."),
        () => ask.choice("n grows from 10 to 100. By how much does 2^n grow?", opts, opts[3], "2^100 / 2^10 = 2^90, about 1.2 × 10^27 times more."),
        () => ask.choice("n grows from 100 to 1,000. By how much does n^2 grow?", opts, opts[2], "(10n)^2 = 100 × n^2."),
        () => ask.choice("n grows from 1,000 to 10,000. By how much does n log n grow?", opts, opts[1], "10,000 × 14 / (1,000 × 10) = 14: ten times for n, and log n grows from 10 to 14."),
        () => ask.choice("n grows from 10,000 to 100,000. By how much does n grow?", opts, opts[0], "It is n itself: 10 times."),
        () => ask.number("At n = 1,000,000 (log n = 20), how many steps does O(n log n) take? Type the whole number.", 20000000, "1,000,000 × 20 = 20,000,000: well within the budget.")
      ];
      const notes = [
        () => `At n = 10 every class is tiny, even 2^n = 1,024.${t ? ` Recorded: at this size the O(n^2) solution (${dur(timeOf(2, 10))}) is as fast as the O(n log n) one (${dur(timeOf(1, 10))}): constant costs win at small n.` : ""}`,
        () => `2^100 is about 1.3 × 10^30: no computer finishes it. The other classes are still small.`,
        () => `n^2 = 10^6 at n = 1,000.${quote(2, 100, 1000)}`,
        () => `n log n = 140,000, but n^2 = 10^8: the whole budget for one second.${quote(1, 1000, 10000)}${quote(2, 1000, 10000)}`,
        () => `n^2 = 10^10 at n = 100,000: about 100 seconds at 10^8 a second.${quote(0, 10000, 100000)}${quote(2, 10000, 100000)}`,
        () => `n^2 would be 10^12: at the recorded rate about ${t && timeOf(2, 100000) ? `${Math.round((timeOf(2, 100000) * 100) / 60000)} minutes` : "hours"}, so it was not run. n log n = 2 × 10^7 and n = 10^6 both fit.${quote(1, 100000, 1000000)}`
      ];
      let k = 0;
      for (let n = 10; n <= 1000000; n *= 10) {
        const logn = log2(n);
        const linear = n, nlogn = n * logn, quadratic = n * n;
        const exponential = rec(Math.pow(2, n));
        at = k;
        rows.push({ logn, linear, nlogn, quadratic, exponential });
        S.step("Count the operations at this n", "double exponential = Math.pow(2, n);", { n, logn, linear, nlogn, quadratic, exponential }, {
          ask: asks[k](),
          note: notes[k](),
          view: view()
        });
        k++;
      }
    }
  });
})();
