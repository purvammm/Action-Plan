/* interview-kit.js · DSA.interview: what the interview screens share (interview.js, mock.js,
 * oa.js, companies.js, codebase.js) and projects.js uses (brief A4, A9, A10; DATA.md
 * "COURSE.interview"). Every accessor falls back to built-in defaults while a bank is empty:
 * the mock formats and OA formats of the brief's A10 table, the five rubric dimensions with
 * written anchors, the OA rules, the integrity statement and the interview protocol.
 * Also: seeded problem choice for mocks and OA simulations (DSA.plan.choose for plan sessions,
 * built on DSA.plan's pure helpers otherwise), the problem sheet that the mock pack and the
 * paper round print, the running mock and OA simulation (state.ivLive) with a banner on every
 * other screen, and the "why this line?" prompts of the "defend your submission" format.
 * Reference: docs/APP-API.md §16. */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const IV = (DSA.interview = DSA.interview || {});
  const bank = () => (DSA.C && DSA.C.interview && typeof DSA.C.interview === "object" && !Array.isArray(DSA.C.interview) ? DSA.C.interview : {});
  const arr = v => (Array.isArray(v) ? v : []);
  const str = v => (typeof v === "string" ? v : "");
  IV.arr = arr; IV.str = str;
  const TAG_RE = /<\/?(p|b|i|em|strong|code|pre|ul|ol|li|br|table|thead|tbody|tr|th|td|sup|sub|a|span|div|h[2-6])\b/i;
  /** Authored text that may be HTML or plain text, as markup (plain text is escaped; `code` in backticks becomes <code>). */
  IV.rich = s => raw(DSA.quiz && DSA.quiz.rich ? DSA.quiz.rich(s) : TAG_RE.test(String(s == null ? "" : s)) ? String(s) : U.esc(s == null ? "" : s).replace(/`([^`]+)`/g, "<code>$1</code>"));
  /** Authored text as plain text (cards, labels, Markdown). */
  IV.plain = s => (DSA.quiz && DSA.quiz.plain ? DSA.quiz.plain(s) : U.stripTags(String(s == null ? "" : s)).replace(/`([^`]+)`/g, "$1").trim());

  // ================================================================ mock formats
  const ROUND_KINDS = ["method", "design", "driver"];
  const KINDS = ["round", "pair", "defend", "paper", "codebase"];
  /** Built-in formats (brief A10), used while COURSE.interview.formats is empty. */
  const FORMATS = [
    { id: "india-dsa", kind: "round", title: "Indian product-company DSA round", minutes: 45, warmup: 5,
      structure: "<p>One medium with a follow-up, or two easy-mediums. Think aloud the whole time, write clean Java and test aloud.</p>",
      pick: { count: 1, difficulty: ["Medium"], kinds: ROUND_KINDS, followup: true } },
    { id: "bigtech", kind: "round", title: "Big Tech coding round", minutes: 45, warmup: 5,
      structure: "<p>One medium-hard problem, or two mediums with optimisation follow-ups.</p>",
      pick: { count: 1, difficulty: ["Medium", "Hard"], kinds: ROUND_KINDS, followup: true } },
    { id: "eu-pair", kind: "pair", title: "European pair-programming round", minutes: 60, warmup: 5,
      structure: "<p>A medium problem framed in a domain such as travel or payments. Discuss the tests first; the tone is collaborative.</p>",
      pick: { count: 1, difficulty: ["Medium"], kinds: ROUND_KINDS, sites: ["original"], followup: true } },
    { id: "defend", kind: "defend", title: "“Defend your submission” review", minutes: 30, warmup: 5,
      structure: "<p>Explain one of your past solutions line by line, justify each choice and handle “what if” changes.</p>" },
    { id: "paper", kind: "paper", title: "Paper round (for in-person interviews)", minutes: 45, warmup: 5,
      structure: "<p>Print the problem, solve it on paper, then type it in and run the harness.</p>",
      pick: { count: 1, difficulty: ["Medium"], kinds: ROUND_KINDS, followup: true } },
    { id: "ai-codebase", kind: "codebase", title: "AI-enabled codebase round (M28)", minutes: 60, warmup: 5,
      structure: "<p>Read, fix, extend and speed up a small Java project, with a scripted assistant whose suggestions you must check.</p>" }
  ];
  const STEPS = {
    round: [[5, "Clarify and work an example"], [5, "Brute force and its cost"], [5, "Improve: agree the approach"], [20, "Code while you explain"], [5, "Test aloud"], [5, "Complexity and the follow-up"]],
    pair: [[5, "Understand the domain"], [10, "Agree the tests first"], [10, "Approach and trade-offs"], [25, "Code together"], [10, "Run the tests and tidy up"]],
    defend: [[5, "Walk through the approach"], [15, "Line by line: why this line?"], [10, "“What if” changes"]],
    paper: [[5, "Clarify and work an example"], [10, "Approach and complexity"], [20, "Write the code on paper"], [10, "Type it in and run the harness"]],
    codebase: [[10, "Read the project and run the tests"], [15, "Find and fix the bug"], [20, "Add the feature"], [15, "Make it faster"]]
  };
  /** The format's kind: round (default), pair, defend, paper or codebase (from `kind`, else the id or title). */
  function kindOf(f) {
    if (!f) return "round";
    if (KINDS.includes(f.kind)) return f.kind;
    const s = `${f.id || ""} ${f.title || ""}`.toLowerCase();
    if (/defend/.test(s)) return "defend";
    if (/paper/.test(s)) return "paper";
    if (/codebase|ai-enabled|\bai\b/.test(s)) return "codebase";
    if (/pair/.test(s)) return "pair";
    return "round";
  }
  function scaleSteps(kind, minutes) {
    const base = STEPS[kind] || STEPS.round;
    const total = base.reduce((a, s) => a + s[0], 0);
    let left = minutes;
    return base.map(([m, label], i) => {
      const v = i === base.length - 1 ? Math.max(1, left) : Math.max(1, Math.round((m * minutes) / total));
      left -= v;
      return { minutes: v, label, html: "" };
    });
  }
  function normFormat(f, i) {
    const kind = kindOf(f);
    const minutes = Math.max(5, Math.round(+f.minutes || (kind === "defend" ? 30 : kind === "codebase" || kind === "pair" ? 60 : 45)));
    const warmup = f.warmup == null ? 5 : Math.max(0, Math.round(+f.warmup || 0));
    const steps = arr(f.steps).filter(s => s && (s.label || s.html)).map(s => ({ minutes: Math.max(0, Math.round(+s.minutes || 0)), label: str(s.label), html: str(s.html) }));
    return Object.assign({}, f, {
      id: String(f.id || "format-" + (i + 1)), title: str(f.title) || "Mock format " + (i + 1), kind, minutes, warmup, structure: str(f.structure),
      steps: steps.length ? steps : scaleSteps(kind, minutes),
      pick: Object.assign({ count: 1, difficulty: ["Medium"], kinds: ROUND_KINDS }, f.pick && typeof f.pick === "object" ? f.pick : {})
    });
  }
  /** The mock formats: COURSE.interview.formats, else the built-in ones. */
  IV.formats = () => { const b = arr(bank().formats).filter(f => f && typeof f === "object"); return (b.length ? b : FORMATS).map(normFormat); };
  IV.format = id => IV.formats().find(f => f.id === id) || null;
  IV.kindOf = kindOf;
  IV.formatsFromBank = () => arr(bank().formats).length > 0;
  IV.KIND_LABEL = { round: "Coding round", pair: "Pair programming", defend: "Explain past code", paper: "Paper first", codebase: "Codebase with an assistant" };

  // ================================================================ the rubric
  const DIMS = [
    { id: "understanding", label: "Understanding and clarifying questions" }, { id: "approach", label: "Approach, complexity and trade-offs" },
    { id: "code", label: "Correct, idiomatic Java" }, { id: "testing", label: "Testing and debugging" }, { id: "communication", label: "Communication while coding" }
  ];
  /** Built-in anchors, used while COURSE.interview.rubric is empty. */
  const ANCHORS = {
    understanding: ["Started coding without restating the problem or asking anything.", "Restated the problem but missed a constraint or an edge case that mattered.", "Asked the questions that matter (empty input, duplicates, ranges, output format) and confirmed the contract with an example.", "Pinned down the contract, the constraints and the target complexity before planning, and said every assumption out loud."],
    approach: ["No working idea, or a pattern that does not fit the problem.", "A brute force with its cost, but no clear way to improve it.", "The brute force, its bottleneck and an optimal or near-optimal idea, with its complexity.", "Compared two approaches with their trade-offs, chose one with reasons and stated its invariant."],
    code: ["The code did not compile or did not run.", "It ran, but with bugs, or the code was hard to follow.", "Correct, readable Java with clear names and the right collections.", "Clean Java 21, correct on edge cases the first time, with no overflow or boxing traps."],
    testing: ["Did not test.", "Ran the given example only.", "Chose edge cases before running and traced one by hand.", "Chose edge cases deliberately (empty, one element, duplicates, extremes), found a bug by tracing and explained the fix."],
    communication: ["Long silent stretches.", "Described what was typed, not why.", "Explained the plan and each step while coding, and used hints well.", "A clear running commentary: the plan, the invariant, the trade-offs and a short summary at each milestone."]
  };
  const GENERIC = ["Not yet", "Partly", "Solid", "Strong"];
  /**
   * rubric() → { dims: [{ id, label, anchors: [{ n: 1–4, text }] }], time, fromBank }: the five
   * dimensions with their written anchors (COURSE.interview.rubric, else the built-in ones).
   */
  IV.rubric = function () {
    const r = bank().rubric && typeof bank().rubric === "object" ? bank().rubric : {};
    const dims = arr(r.dimensions).filter(d => d && d.id);
    const list = (dims.length ? dims : DIMS).map(d => {
      const a = arr(d.anchors).length >= 4 ? d.anchors.slice(0, 4) : ANCHORS[d.id] || GENERIC;
      const base = DIMS.find(x => x.id === d.id);
      return { id: String(d.id), label: str(d.label) || (base ? base.label : d.id), anchors: a.map((t, i) => ({ n: i + 1, text: String(t).replace(/^\s*[1-4]\s*[·.:)\u2013-]\s*/, "") })) };
    });
    return { dims: list, time: str(r.time), fromBank: dims.length > 0 };
  };
  /** The mean of a scores object (null when empty). */
  IV.mean = scores => { const v = Object.values(scores || {}).map(Number).filter(x => isFinite(x) && x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  /** One repair suggestion per dimension, offered after scoring. */
  IV.REPAIRS = {
    understanding: "Before planning, ask three clarifying questions and restate the contract with one example.",
    approach: "Say the brute force and its cost first, then name the bottleneck before improving it.",
    code: "Write the template for this pattern from a blank editor twice this week.",
    testing: "Name three edge cases before running anything, and trace one by hand.",
    communication: "Practise one solved problem aloud with a 2-minute timer, saying the invariant."
  };

  // ================================================================ OA formats, rules, integrity, protocol
  const OA_FORMATS = [
    { id: "codesignal", title: "OA simulation, CodeSignal style", minutes: 70, tasks: 4, difficulty: ["Easy", "Medium", "Medium", "Hard"], partialCredit: true,
      html: "<p>Four tasks of rising difficulty in 70 minutes, in any order. Every passed test earns credit, so a partial solution is worth submitting.</p>" },
    { id: "hackerrank", title: "OA simulation, Amazon or HackerRank style", minutes: 90, tasks: 2, difficulty: ["Medium", "Hard"], stdin: true, partialCredit: true,
      html: "<p>Two problems in 90 minutes, reading standard input where the problem is judge-style, with hidden edge-case and performance tests and partial credit.</p>" }
  ];
  /** The OA formats: COURSE.interview.oaFormats, else the built-in CodeSignal and HackerRank styles. */
  IV.oaFormats = function () {
    const b = arr(bank().oaFormats).filter(f => f && f.id);
    return (b.length ? b : OA_FORMATS).map(f => {
      const diff = arr(f.difficulty).length ? f.difficulty.slice() : ["Medium", "Hard"];
      return Object.assign({}, f, { title: str(f.title) || f.id, minutes: Math.max(5, Math.round(+f.minutes || 70)), tasks: Math.max(1, Math.round(+f.tasks || diff.length)), difficulty: diff, partialCredit: f.partialCredit !== false, html: str(f.html) });
    });
  };
  IV.oaFormat = id => IV.oaFormats().find(f => f.id === id) || null;
  const OA_RULES = ["A fixed clock that cannot be paused", "Input from standard input where the problem is judge-style", "Hidden edge-case and performance tests; partial credit per passed test", "Plain mode: no autocomplete, no paste", "Honour system: no other tabs, no AI assistants"];
  IV.oaRules = () => { const b = arr(bank().oaRules).filter(x => typeof x === "string" && x.trim()); return b.length ? b : OA_RULES; };
  /** The honour-system checklist ticked before an OA simulation starts. */
  IV.HONOUR = [
    { id: "tabs", label: "I have closed every other tab and window, and I will not open one until I submit." },
    { id: "ai", label: "I will not use AI assistants, search engines or written solutions." },
    { id: "plain", label: "I will write the code in plain mode: this page's editor, or a plain text editor with autocomplete off." },
    { id: "time", label: "I can stay for the whole time: the clock cannot be paused." }
  ];
  const INTEGRITY = "<p>Unapproved tools, including AI assistants, can disqualify a candidate in a real online assessment or interview. Practise without them: it is the only way to know what you can really do.</p>";
  IV.integrityHTML = () => raw(str(bank().integrity).trim() || INTEGRITY);
  IV.integrity = () => ui.callout("warn", IV.integrityHTML(), { title: "Integrity", icon: "shield", cls: "iv-integrity" });
  /** The interview protocol, step by step (COURSE.interview.protocol is shown with it when written). */
  IV.PROTOCOL = [
    { id: "clarify", label: "Clarify", text: "Restate the problem; ask about empty input, duplicates, ranges and the output format." },
    { id: "examples", label: "Examples", text: "Work one small example by hand, then one edge case." },
    { id: "brute", label: "Brute force", text: "Say the simplest correct idea and what it costs." },
    { id: "improve", label: "Improve", text: "Name the bottleneck and the better idea; agree it before you code." },
    { id: "code", label: "Code", text: "Write clean Java and explain each part as you go." },
    { id: "test", label: "Test aloud", text: "Trace the code on the example and an edge case before you run it." },
    { id: "complexity", label: "Complexity", text: "Give the time and the space, and what changes at larger inputs." }
  ];
  IV.protocolHTML = () => str(bank().protocol).trim();

  // ================================================================ other banks
  /** { checkedOn, note, rows }: the company formats table (an array of rows is accepted too). */
  IV.companies = function () {
    const c = bank().companies;
    const o = Array.isArray(c) ? { rows: c } : c && typeof c === "object" ? c : {};
    return { checkedOn: U.isISODate(o.checkedOn) ? o.checkedOn : null, note: str(o.note), rows: arr(o.rows).filter(r => r && r.company) };
  };
  IV.star = () => arr(bank().star).filter(s => s && s.id && s.prompt);
  IV.questions = () => arr(DSA.C && DSA.C.questions).filter(q => q && q.id && q.q);
  IV.question = id => IV.questions().find(q => q.id === id) || null;
  IV.CATEGORIES = [["internals", "Data-structure internals and costs"], ["java", "Java for DSA"], ["choosing", "Choosing algorithms and trade-offs"], ["proofs", "Correctness and proofs"], ["testing", "Testing and debugging"]];
  IV.categoryLabel = id => (IV.CATEGORIES.find(c => c[0] === id) || [id, id ? String(id) : "Other"])[1];
  IV.LEVELS = [["1", "Easy"], ["2", "Medium"], ["3", "Hard"]];
  /** A question's difficulty as "1", "2" or "3" (numbers 1–3, or Easy/Medium/Hard). */
  IV.levelOf = q => { const d = q && q.difficulty; if (d === 1 || d === 2 || d === 3 || /^[123]$/.test(String(d))) return String(d); const i = ["easy", "medium", "hard"].indexOf(String(d || "").toLowerCase()); return i >= 0 ? String(i + 1) : ""; };
  IV.FREQ = [["very common", "Very common"], ["common", "Common"], ["occasional", "Occasional"]];
  IV.freqOf = q => { const f = String((q && q.frequency) || "").toLowerCase().trim(); return IV.FREQ.some(x => x[0] === f) ? f : ""; };

  // ================================================================ problems
  IV.problem = pid => (pid && DSA.course.problem(pid)) || null;
  IV.plabel = pid => { const p = IV.problem(pid); return p ? [p.source, p.title].filter(Boolean).join(" · ") : String(pid || ""); };
  IV.ready = p => !!(p && p.kind === "core" && p.ready && p.harness);
  IV.expectedTotal = p => {
    const h = p && p.harness;
    if (!h) return 0;
    const s = h.kind === "stdin" ? h.stdin || {} : h;
    return arr(s.tests).length + arr(s.hidden).length + arr(s.perf).length;
  };
  /** The suite in order: [{ kind: "visible" | "hidden" | "perf" }] (one entry per test of the pass pattern). */
  IV.suiteKinds = p => {
    const h = (p && p.harness) || {};
    const s = h.kind === "stdin" ? h.stdin || {} : h;
    return [].concat(arr(s.tests).map(() => "visible"), arr(s.hidden).map(() => "hidden"), arr(s.perf).map(() => "perf"));
  };
  function fmtValue(v) {
    if (v === undefined) return "";
    if (v === null || typeof v !== "object") return typeof v === "string" ? JSON.stringify(v) : String(v);
    if (Array.isArray(v)) return "[" + v.map(fmtValue).join(", ") + "]";
    return "{" + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + fmtValue(x)).join(", ") + "}";
  }
  IV.fmtValue = fmtValue;
  const clip = (s, n) => (s.length > n ? s.slice(0, n) + ` … (${U.fmtNum(s.length - n)} more characters)` : s);
  /** Worked examples: an original's own examples, else the visible tests ({ input, output, stdin }). */
  IV.examples = function (p, max = 3) {
    if (!p) return [];
    if (arr(p.examples).length) return p.examples.slice(0, max).map(e => ({ input: String(e.input == null ? "" : e.input), output: String(e.output == null ? "" : e.output), explain: str(e.explain), stdin: /\n/.test(String(e.input || "")) }));
    const h = p.harness;
    if (!h) return [];
    if (h.kind === "stdin") return arr(h.stdin && h.stdin.tests).slice(0, max).map(t => ({ input: clip(String(t.in || ""), 700), output: clip(String(t.out || ""), 400), stdin: true }));
    return arr(h.tests).slice(0, max).map(t => {
      const input = t.ops ? t.ops.map((op, i) => `${op}(${arr((t.a || [])[i]).map(fmtValue).join(", ")})`).join(", ") : arr(t.a).map((v, i) => (h.params && h.params[i] ? h.params[i] + " = " : "") + fmtValue(v)).join(", ");
      return { input: clip(input, 700), output: clip(t.e === undefined ? "" : fmtValue(t.e), 400), stdin: false };
    });
  };
  /**
   * problemSheet(p, { level, clarify, hints, followups, examples }) → the problem as a printable
   * sheet: the statement or paraphrased contract, examples and constraints; with clarify, hints
   * and followups also the interviewer's parts (answers to clarifying questions, the hints in
   * order, the follow-up questions with short answers).
   */
  IV.problemSheet = function (p, o = {}) {
    if (!p) return "";
    const h = "h" + U.clamp(+o.level || 3, 2, 5);
    const H = text => raw(`<${h} class="iv-sheet-h">${U.esc(text)}</${h}>`);
    const ex = IV.examples(p, o.examples || 3);
    const io = (t, block) => (block ? html`<pre class="iv-io">${t}</pre>` : html`<code class="iv-io-inline">${t}</code>`);
    const hints = p.hints || {};
    const hintList = [["Hint 1", hints.h1], ["Hint 2", hints.h2], ["The key idea", hints.idea]].filter(x => x[1]);
    return html`<div class="iv-sheet">
      ${H(p.statement ? "The problem" : "The contract")}<div class="prose">${raw(p.statement || p.contract || "<p>The contract of this problem is not written yet. Use the official page.</p>")}</div>
      ${ex.length ? html`${H("Examples")}<ol class="iv-examples">${ex.map(e => html`<li><dl class="meta-list"><dt>Input</dt><dd>${io(e.input, e.stdin)}</dd><dt>Output</dt><dd>${io(e.output, e.stdin)}</dd></dl>${e.explain ? html`<div class="prose small mt-2">${raw(e.explain)}</div>` : ""}</li>`)}</ol>` : ""}
      ${p.constraints ? html`${H("Constraints")}<div class="prose">${raw(p.constraints)}</div>` : ""}
      ${o.clarify && arr(p.clarify).length ? html`${H("Answers to clarifying questions")}<ul class="iv-qa">${p.clarify.map(c => html`<li><b>${IV.rich(c.q)}</b> ${IV.rich(c.a)}</li>`)}</ul>` : ""}
      ${o.hints ? html`${H("Hints, in order")}${hintList.length ? html`<ol class="iv-hints">${hintList.map(([l, t]) => html`<li><b>${l}.</b> ${raw(t)}</li>`)}</ol>` : html`<p class="muted">No hints are written for this problem yet.</p>`}` : ""}
      ${o.followups ? html`${H("Follow-up questions")}${arr(p.followups).length ? html`<ol class="iv-qa">${p.followups.map(f => html`<li><b>${IV.rich(f.q)}</b><br><span class="muted">${IV.rich(f.a)}</span></li>`)}</ol>` : html`<p class="muted">No follow-ups are written for this problem yet: ask how the cost changes when n grows tenfold, and what breaks with duplicates.</p>`}` : ""}
    </div>`;
  };

  // ================================================================ problem choice
  /** The ready core problems a mock or OA may use, the problems seen before, and the coverage test. */
  function pool(session) {
    const C = DSA.C || {}, data = DSA.store.data;
    const PL = DSA.plan, P = PL && PL.pure;
    let X = null, covered = null;
    try { X = PL && PL.index ? PL.index(C) : null; covered = PL && PL.coveredPatterns ? PL.coveredPatterns() : null; } catch (e) { X = null; covered = null; }
    const seen = P && P.seenProblems ? P.seenProblems(data, session) : new Set(Object.keys(data.problems || {}).filter(id => data.problems[id] && (data.problems[id].seen || data.problems[id].status)));
    const ids = Object.keys(C.problems || {}).filter(id => { const p = C.problems[id]; return p && p.ready !== false && p.harness && !(X && (X.reserved.has(id) || X.heldBack.has(id))); }).sort();
    const isCov = id => { if (!covered || !P || !P.isCovered) return true; try { return P.isCovered(C, covered, C.problems[id]); } catch (e) { return true; } };
    return { ids, seen, isCov, X };
  }
  /**
   * pick(seed, { count, difficulty, kinds, sites, stdin, exclude, session }) → problem ids: a
   * seeded choice of ready core problems, unseen and covered first (then unseen, then any).
   * Never checkpoint or final-OA problems, nor the held-back OA pool.
   */
  IV.pick = function (seed, want = {}) {
    const { ids, seen, isCov } = pool(want.session);
    const C = DSA.C || {}, r = U.rng(String(seed)), n = Math.max(1, want.count || 1);
    const ok = id => { const p = C.problems[id]; return (!arr(want.difficulty).length || want.difficulty.includes(p.difficulty)) && (!arr(want.kinds).length || want.kinds.includes(p.harness.kind)) && !arr(want.exclude).includes(id); };
    const pref = id => (!arr(want.sites).length || want.sites.includes(C.problems[id].site)) && (!want.stdin || C.problems[id].harness.kind === "stdin");
    const tiers = [ids.filter(id => ok(id) && !seen.has(id) && isCov(id) && pref(id)), ids.filter(id => ok(id) && !seen.has(id) && isCov(id)), ids.filter(id => ok(id) && !seen.has(id)), ids.filter(ok)];
    const out = [];
    let tier = -1;
    for (let t = 0; t < tiers.length && out.length < n; t++) for (const id of r.shuffle(tiers[t])) { if (out.length >= n) break; if (!out.includes(id)) { out.push(id); tier = Math.max(tier, t); } }
    out.tier = tier;
    return out;
  };
  const PLAN_MOCK = /^(wk-\d+|iv-\d+-\d+|m28-cp)$/, PLAN_OA = /^(wk-\d+|iv-\d+-\d+|m28-oa)$/;
  IV.isAdhoc = id => /^adhoc-\d{1,16}$/.test(String(id || ""));
  IV.newAdhoc = () => "adhoc-" + Date.now();
  IV.validMockId = id => PLAN_MOCK.test(id) || IV.isAdhoc(id);
  IV.validOAId = id => PLAN_OA.test(id) || IV.isAdhoc(id);
  IV.isPlanId = id => PLAN_MOCK.test(id) || PLAN_OA.test(id);
  /** The plan item of a plan session, or null. */
  IV.planInfo = id => { if (!IV.isPlanId(id) || !DSA.plan || !DSA.plan.session) return null; try { return DSA.plan.session(id); } catch (e) { return null; } };
  /** What the plan holds in this slot: "mock", "oa", "mixed", "revision" or null (unknown, or no plan engine). */
  IV.planType = id => {
    if (id === "m28-cp") return "mock";
    if (id === "m28-oa") return "oa";
    const it = IV.planInfo(id);
    return it ? it.sub || (it.rec && it.rec.type) || null : null;
  };
  /** { href, label } of the session page for plan ids, else null. */
  IV.sessionLink = id => { if (!IV.isPlanId(id)) return null; const it = IV.planInfo(id); return { href: "#/session/" + encodeURIComponent(id), label: (it && it.title) || DSA.course.label(id) || id }; };
  /** A readable name for a mock or OA id: the plan title, or "Ad-hoc, 24 Dec 2026, 19:05". */
  IV.titleOf = (id, what) => {
    if (IV.isAdhoc(id)) { const t = +id.slice(6); return `Ad-hoc ${what}${isFinite(t) && t > 0 ? ", " + U.fmtDateTime(t) : ""}`; }
    const it = IV.planInfo(id);
    return (it && it.title) || DSA.course.label(id) || id;
  };
  /**
   * mockChoice(id, format) → { problems, warmup, note, source: "plan" | "seeded" | "frozen" }:
   * plan sessions take DSA.plan.choose(id) (frozen when the session starts), topped up when the
   * format asks for more problems; ad-hoc mocks pick by the format's `pick`, seeded by the id.
   * The warm-up is an unseen easy problem. Defend and codebase formats choose no new problem.
   */
  IV.mockChoice = function (id, fmt) {
    fmt = fmt || IV.formats()[0];
    const kind = kindOf(fmt);
    const L = IV.live().mock;
    if (L && L.id === id) return { problems: arr(L.problems).slice(), warmup: L.warmup || null, note: null, source: "frozen" };
    const saved = arr(DSA.store.data.mocks).find(m => m && m.session === id);
    if (saved) return { problems: arr(saved.problems).slice(), warmup: saved.warmup || null, note: null, source: "frozen" };
    let problems = [], warmup = null, note = null, source = "seeded";
    if (kind !== "defend" && kind !== "codebase") {
      if (!IV.isAdhoc(id) && DSA.plan && DSA.plan.choose) {
        try { const ch = DSA.plan.choose(id); problems = arr(ch.problems).slice(); warmup = ch.warmup || null; note = ch.note || null; source = "plan"; } catch (e) { problems = []; }
      }
      const want = Math.max(1, +fmt.pick.count || 1);
      if (problems.length < want) {
        const more = IV.pick(id, Object.assign({}, fmt.pick, { count: want - problems.length, exclude: problems, session: id }));
        if (more.tier >= 3 && !note) note = "No unseen problem of this kind matches the patterns you have covered, so this mock repeats one you have met.";
        problems = problems.concat(more);
      }
      if (!problems.length) note = note || "No ready problem matches this format yet.";
    }
    if (!warmup && fmt.warmup > 0) warmup = IV.pick("warm-" + id, { count: 1, difficulty: ["Easy"], exclude: problems, session: id })[0] || null;
    return { problems, warmup, note, source };
  };
  /**
   * oaChoice(id, format) → { problems, format, minutes, fixed, note }: m28-oa takes
   * COURSE.assessments.finalOA (or the outline's assessment problems); plan sessions take
   * DSA.plan.choose(id); ad-hoc ones DSA.plan.pure.chooseOA, else one seeded problem per
   * difficulty slot of the format (judge-style first for standard-input formats).
   */
  IV.oaChoice = function (id, fmt) {
    const L = IV.live().oa;
    if (L && L.id === id) return { problems: arr(L.problems).slice(), format: L.format, minutes: L.minutes, frozen: true };
    if (id === "m28-oa") {
      const A = (DSA.C.assessments && DSA.C.assessments.finalOA) || {};
      const m = DSA.course.module("m28");
      const ps = arr(A.problems).length ? A.problems : (m && m.assessment && arr(m.assessment.problems)) || [];
      return { problems: ps.slice(), format: A.format || "hackerrank", minutes: +A.minutes || null, fixed: true };
    }
    fmt = fmt || IV.oaFormats()[0];
    let res = null;
    if (!IV.isAdhoc(id) && DSA.plan && DSA.plan.choose) {
      try { const ch = DSA.plan.choose(id); res = { problems: arr(ch.problems).slice(), format: ch.format || fmt.id, note: ch.note || null, frozen: !!ch.frozen }; } catch (e) { res = null; }
    }
    if (!res && DSA.plan && DSA.plan.pure && DSA.plan.pure.chooseOA) {
      try { const ch = DSA.plan.pure.chooseOA(DSA.store.data, DSA.C, id, { format: fmt.id }); res = { problems: arr(ch.problems).slice(), format: fmt.id, note: null }; } catch (e) { res = null; }
    }
    res = res || { problems: [], format: fmt.id, note: null };
    if (res.frozen) return res;
    // early in the course few patterns are covered: fill the missing difficulty slots from any unseen ready problem
    const slots = fmt.difficulty.slice(0, fmt.tasks);
    if (res.problems.length < slots.length) {
      let relaxed = false;
      slots.slice(res.problems.length).forEach((d, i) => { const got = IV.pick(`${id}-${res.problems.length + i}`, { count: 1, difficulty: [d], exclude: res.problems, stdin: !!fmt.stdin, session: id }); if (got[0]) { res.problems.push(got[0]); if (got.tier >= 2) relaxed = true; } });
      if (relaxed) res.note = "Few patterns are covered so far, so some tasks may use patterns you have not learned yet.";
      if (!res.problems.length) res.note = "No ready problem matches this format yet.";
    }
    return res;
  };

  // ================================================================ "defend your submission"
  const WHY = [
    [/\bwhile\s*\(/, "Why does this loop stop, and what is true each time an iteration starts?"],
    [/\bfor\s*\(/, "Why these loop bounds? What changes with < instead of <=, or with a start of 1?"],
    [/\b(mid|middle)\s*=/, "Why this midpoint, and why can it not overflow?"],
    [/new\s+(HashMap|HashSet|TreeMap|TreeSet|ArrayDeque|PriorityQueue|LinkedList|ArrayList|int|long|boolean)\b/, m => `Why ${/^[a-z]/.test(m[1]) ? "an array of " + m[1] : "a " + m[1]} here, and what does each operation on it cost?`],
    [/\bif\s*\(/, "Why this condition? Give an input where the other branch runs."],
    [/\blong\b/, "Why long here? Show an input that would overflow an int."],
    [/\b(Arrays|Collections)\.sort\b|\.sort\(/, "Why sort, and what does the sort cost here?"],
    [/\breturn\b/, "Why is this the answer? Which invariant guarantees it?"]
  ];
  /** prompts(code, p) → { lines: [{ line, code, q }], whatIf: [text] } for the "defend your submission" review. */
  IV.whyPrompts = function (code, p) {
    const lines = String(code || "").split("\n"), found = [];
    lines.forEach((text, i) => {
      const t = text.trim();
      if (!t || /^(\/\/|\/\*|\*|import |package |@)/.test(t) || /^[{}();]+$/.test(t) || /^(public |private |static |class |final )*class\s/.test(t)) return;
      for (const [re, q] of WHY) { const m = re.exec(t); if (m) { found.push({ line: i + 1, code: t.length > 90 ? t.slice(0, 88) + "…" : t, q: typeof q === "function" ? q(m) : q }); break; } }
    });
    // keep at most eight, spread over the file, never the same question twice in a row
    let picked = found;
    if (found.length > 8) { picked = []; for (let k = 0; k < 8; k++) picked.push(found[Math.round((k * (found.length - 1)) / 7)]); }
    const whatIf = arr(p && p.followups).map(f => IV.plain(f.q)).filter(Boolean).slice(0, 2)
      .concat(arr(p && p.variations).map(v => IV.plain(v).split(/(?<=[.?!])\s/)[0]).filter(Boolean).slice(0, 2));
    if (whatIf.length < 3) whatIf.push("What if n were ten times larger: which line becomes the bottleneck?", "What if the input could contain duplicates or negative numbers?", "What if you had to answer many queries on the same input?");
    return { lines: picked, whatIf: U.uniq(whatIf).slice(0, 4) };
  };

  // ================================================================ the running mock and OA (state.ivLive)
  IV.live = () => { const d = DSA.store.data; const l = d && d.ivLive; return l && typeof l === "object" ? l : {}; };
  /** Sets (rec) or clears (null) the running mock or OA: kind "mock" | "oa". Saved at once. */
  IV.setLive = (kind, rec) => DSA.store.update(d => {
    const l = (d.ivLive = d.ivLive && typeof d.ivLive === "object" ? d.ivLive : {});
    if (rec) l[kind] = rec; else delete l[kind];
    if (!l.mock && !l.oa) delete d.ivLive;
  }, { reason: "iv-live", now: true });
  /** Changes the running mock or OA in place (fn(rec, data)); returns fn's result. */
  IV.updateLive = (kind, fn, opts) => DSA.store.update(d => { const l = d.ivLive && d.ivLive[kind]; return l ? fn(l, d) : undefined; }, Object.assign({ reason: "iv-live" }, opts));
  const hm = ms => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  IV.hm = hm;
  /** Banners for a mock or OA simulation that runs while another screen is open (static text: no ticking live region). */
  function refreshBanners() {
    if (!DSA.shell || !DSA.shell.banner || !DSA.store.data) return;
    const cur = DSA.router.current();
    const L = IV.live();
    const on = (name, id) => !!(cur && cur.name === name && cur.args[0] === id);
    const set = (bid, sig, o) => {
      const el = document.querySelector(`#banners [data-banner="${bid}"]`);
      if (el && el.dataset.sig === sig) return;
      const b = DSA.shell.banner(bid, o);
      if (b) b.dataset.sig = sig;
    };
    const mk = L.mock;
    if (mk && mk.id && !on("mock", mk.id)) {
      const text = mk.endedAt ? "The round is over: score it on the rubric while it is fresh." : `Started at ${hm(mk.startedAt)}. The clock does not stop.`;
      set("iv-mock", "m" + mk.id + text, { tone: "info", icon: "interview", title: "Mock interview in progress", text, actions: [{ label: "Back to the mock", primary: true, onClick: () => DSA.router.go("#/mock/" + mk.id) }] });
    } else DSA.shell.clearBanner("iv-mock");
    const oa = L.oa;
    if (oa && oa.id && !on("oa", oa.id)) {
      const left = Math.max(0, Math.ceil((oa.endsAt - Date.now()) / 60000));
      const text = `It ends at ${hm(oa.endsAt)}${left ? `, in ${U.plural(left, "minute")}` : ""}, and is submitted automatically then. The clock does not stop.`;
      set("iv-oa", "o" + oa.id + text, { tone: "info", icon: "shield", title: "OA simulation running", text, actions: [{ label: "Back to the OA", primary: true, onClick: () => DSA.router.go("#/oa/" + oa.id) }] });
    } else DSA.shell.clearBanner("iv-oa");
  }
  IV.refreshBanners = refreshBanners;
  if (DSA.router && DSA.router.on) DSA.router.on("route", () => { try { refreshBanners(); } catch (e) { console.error("DSA: interview banners failed", e); } });

  // ================================================================ small view helpers
  IV.diffBadge = d => (d ? ui.badge(d, d === "Hard" ? "bad" : d === "Medium" ? "warn" : "ok") : "");
  /** The sub-navigation shared by the interview screens. */
  IV.subnav = current => {
    const items = [["interview", "#/interview", "Questions"], ["star", "#/interview?view=star", "Behavioural (STAR)"], ["mocks", "#/mocks", "Mocks"], ["oa", "#/oa", "OA simulations"], ["companies", "#/companies", "Company formats"], ["codebase", "#/codebase", "Codebase round"]];
    return html`<nav class="iv-subnav no-print" aria-label="Interview preparation"><ul class="list-plain" role="list">${items.map(([id, href, label]) => html`<li><a class="iv-subnav-link" href="${href}"${id === current ? raw(' aria-current="page"') : ""}>${label}</a></li>`)}</ul></nav>`;
  };
  /** "12:05" from milliseconds (minutes can exceed 59: "75:00"). */
  IV.clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${U.pad2(s % 60)}`; };
  /** A sentence of a pass pattern: "8 of 10 visible, 3 of 4 hidden, 1 of 2 performance". */
  IV.patternParts = (p, pattern) => {
    const kinds = IV.suiteKinds(p);
    const c = { visible: [0, 0], hidden: [0, 0], perf: [0, 0] };
    [...String(pattern || "")].forEach((ch, i) => { const k = kinds[i] || "visible"; c[k][1]++; if (ch === "1") c[k][0]++; });
    return [["visible", "visible"], ["hidden", "hidden"], ["perf", "performance"]].filter(([k]) => c[k][1]).map(([k, l]) => `${c[k][0]} of ${c[k][1]} ${l}`).join(", ");
  };
  /** The pass pattern as cells with icons and text (never colour alone). */
  IV.patternHTML = (p, pattern) => {
    const kinds = IV.suiteKinds(p);
    return html`<ol class="iv-pattern" aria-label="Pass pattern, one entry per test">${[...String(pattern || "")].map((ch, i) => { const k = kinds[i] === "perf" ? "performance" : kinds[i] || "visible"; return html`<li class="${ch === "1" ? "is-pass" : "is-fail"}" title="${`Test ${i + 1}, ${k}: ${ch === "1" ? "passed" : "failed"}`}">${ui.icon(ch === "1" ? "check" : "x")}<span class="sr-only">Test ${i + 1}, ${k}, ${ch === "1" ? "passed" : "failed"}</span></li>`; })}</ol>`;
  };
})();
