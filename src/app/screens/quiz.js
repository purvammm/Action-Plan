/* quiz.js · DSA.quiz: tolerant answer matching (pure functions, unit-tested by
 * tests/unit/quiz.test.mjs), the question renderer shared by quizzes and lessons, and the
 * #/quiz/<id> screen:
 *   #/quiz                 the quizzes there are (module quizzes and this week's mixed quiz)
 *   #/quiz/<mid>           a module quiz (DSA.C.modules[mid].quiz)
 *   #/quiz/<lid>.quick     a lesson's three quick questions
 *   #/quiz/weekly-<n>      a weekly mixed quiz: 10 questions interleaving the quizzes of the
 *                          modules covered so far, seeded by n; module labels stay hidden until
 *                          the answers are checked
 * Question types (AUTHORING §4.4): single, multi, short (tolerant matching), order, match. Every
 * option's explanation is shown after checking. Attempts go to state.quizzes[id] as
 * { at, score, total, seconds, wrong: [questionIndex] } (a retry of the misses adds retry: true).
 * Nothing at load time touches the DOM, so Node can load this file for the unit tests. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const DSA = (G.DSA = G.DSA || {});
  const Q = (DSA.quiz = DSA.quiz || {});
  const U = () => DSA.util || {};

  // ------------------------------------------------------------ text helpers
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ESC[c]);
  const TAG_RE = /<\/?(code|b|i|em|strong|sup|sub|br|p|ul|ol|li|pre|span|kbd|small|a|table|tr|td|th)\b[^>]*>/i;
  const stripTags = s => (U().stripTags ? U().stripTags(s) : String(s == null ? "" : s).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
  /** Authored text as markup: HTML is kept (trusted content), plain text is escaped and `code` spans become <code>. */
  function rich(s) {
    const t = String(s == null ? "" : s);
    if (TAG_RE.test(t)) return t;
    return esc(t).replace(/`([^`]+)`/g, "<code>$1</code>");
  }
  /** Authored text as plain text (for cards, options and labels). */
  function plain(s) {
    const t = String(s == null ? "" : s);
    return (TAG_RE.test(t) ? stripTags(t).replace(/\s+([?.,;:!)\]])/g, "$1").replace(/([(\[])\s+/g, "$1") : t).replace(/`([^`]+)`/g, "$1").trim();
  }
  Q.rich = rich;
  Q.plain = plain;

  // ------------------------------------------------------------ tolerant matching (pure)
  const baseNorm = s => (U().normAnswer ? U().normAnswer(s) : String(s == null ? "" : s).normalize("NFKC").toLowerCase().replace(/[\u2212\u2010-\u2015]/g, "-").replace(/\s+/g, "").replace(/\.$/, ""));
  const QUOTED = /^(['"`\u2018\u201c])([\s\S]*)(['"`\u2019\u201d])$/;
  const stripQuotes = s => { let t = String(s == null ? "" : s).trim(); for (let k = 0; k < 2; k++) { const m = QUOTED.exec(t); if (m && t.length >= 2) t = m[2].trim(); } return t; };
  /**
   * normText(" The hash map. ") → "hashmap": surrounding quotes, a leading article, trailing
   * punctuation, case, spaces, Unicode minus and dashes are ignored.
   */
  function normText(s) {
    let t = stripQuotes(String(s == null ? "" : s).normalize("NFKC"));
    t = t.replace(/^(the|a|an)\s+/i, "").replace(/[\s.,;:!?]+$/, "");
    return baseNorm(t);
  }
  /** Optimal-string-alignment distance (insertions, deletions, substitutions, adjacent swaps), capped at max + 1. */
  function editDistance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev2 = null, prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let best = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v;
        if (v < best) best = v;
      }
      if (best > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  }
  /** A typed number ("−3", "1,000", "100_000", "2.5e3") or null. */
  function asNumber(s) {
    let t = String(s == null ? "" : s).trim().replace(/[\u2212\u2013]/g, "-");
    if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, "");
    if (/^[-+]?\d+(_\d+)+$/.test(t)) t = t.replace(/_/g, "");
    return /^[-+]?(\d+(\.\d*)?|\.\d+)(e[-+]?\d+)?$/i.test(t) ? Number(t) : null;
  }
  const sameNumber = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  const listOf = v => (Array.isArray(v) ? v : v == null ? [] : [v]).filter(x => x != null && String(x).trim() !== "");
  /**
   * matchText(given, accepted) → true, false, or null when nothing was typed. Tolerant: case,
   * spaces, quotes, a leading article and trailing punctuation are ignored, equal numbers match
   * ("1,000" = "1000"), and a one-letter slip is forgiven in words of six letters or more (two in
   * words of twelve or more). Pass { typos: false } to switch the slip tolerance off.
   */
  function matchText(given, accepted, opts = {}) {
    const g = normText(given);
    if (!g) return null;
    const gn = asNumber(given);
    for (const a of listOf(accepted)) {
      const na = normText(a);
      if (!na) continue;
      if (g === na) return true;
      const an = asNumber(a);
      if (gn != null && an != null && sameNumber(gn, an)) return true;
      if (opts.typos !== false && na.length >= 6 && /^[a-z]+$/.test(na) && /^[a-z]+$/.test(g)) {
        const max = na.length >= 12 ? 2 : 1;
        if (editDistance(g, na, max) <= max) return true;
      }
    }
    return false;
  }
  /** Code as compared: no whitespace, no trailing semicolons, Unicode minus and quotes as ASCII. Case is kept (Java is case-sensitive). */
  const normCode = s => String(s == null ? "" : s).normalize("NFKC").replace(/[\u2212\u2013\u2014]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, "").replace(/;+$/, "");
  /**
   * matchCode(given, accepted) → true, false or null (nothing typed). Whitespace and a final
   * semicolon do not matter; a whole typed line that contains an accepted fragment of six or more
   * characters also counts ("int[] diff = new int[n + 1];" contains "new int[n + 1]").
   */
  function matchCode(given, accepted) {
    const g = normCode(given);
    if (!g) return null;
    for (const a of listOf(accepted)) {
      const na = normCode(a);
      if (!na) continue;
      if (g === na) return true;
      if (na.length >= 6 && g.length <= na.length + 60 && g.includes(na)) return true;
    }
    return false;
  }
  /** The inside of the first O(…) (or Θ(…)) with balanced parentheses, else the text itself. */
  function bigOBody(t) {
    const i = t.search(/[oθ]\s*\(/);
    if (i < 0 || (i > 0 && /[a-z]/.test(t[i - 1]))) return t;
    const start = t.indexOf("(", i);
    let depth = 0;
    for (let j = start; j < t.length; j++) {
      if (t[j] === "(") depth++;
      else if (t[j] === ")") { depth--; if (depth === 0) return t.slice(start + 1, j); }
    }
    return t.slice(start + 1);
  }
  const CX_WORDS = { constant: "1", logarithmic: "logn", linear: "n", linearithmic: "nlogn", quadratic: "n^2", cubic: "n^3", exponential: "2^n" };
  function sortTerms(t) {
    const terms = [];
    let depth = 0, cur = "";
    for (const ch of t) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === "+" && depth === 0) { terms.push(cur); cur = ""; } else cur += ch;
    }
    terms.push(cur);
    return terms.filter(Boolean).sort().join("+");
  }
  /** Sorts the + terms at every level of parentheses: "(n+m)logn" and "(m+n)logn" agree. */
  function canonTerms(t) {
    const marks = [];
    let prev;
    do {
      prev = t;
      t = t.replace(/\(([^()]*)\)/g, (m, inner) => { marks.push("(" + sortTerms(inner) + ")"); return "\u0001" + (marks.length - 1) + "\u0002"; });
    } while (t !== prev);
    t = sortTerms(t);
    for (let guard = 0; /\u0001\d+\u0002/.test(t) && guard < 50; guard++) t = t.replace(/\u0001(\d+)\u0002/g, (m, k) => marks[+k]);
    return t;
  }
  /** normComplexity("O(n log n) time") → "nlogn"; "O(q + n)" → "n+q"; "n²" → "n^2"; "linear" → "n". */
  function normComplexity(s) {
    let t = String(s == null ? "" : s).replace(/²/g, "^2").replace(/³/g, "^3").replace(/⁴/g, "^4").replace(/ⁿ/g, "^n").replace(/ᵏ/g, "^k").replace(/√\s*\(?([a-z0-9]+)\)?/gi, "sqrt($1)");
    t = t.normalize("NFKC").toLowerCase().trim();
    const word = t.replace(/\s+(time|space)$/, "");
    if (CX_WORDS[word]) return CX_WORDS[word];
    t = bigOBody(t);
    t = t.replace(/\s+/g, "").replace(/[·*×⋅]/g, "").replace(/lg/g, "log").replace(/log_?2/g, "log").replace(/log\(([a-z0-9]+)\)/g, "log$1");
    t = t.replace(/\b(time|space)$/, "");
    return canonTerms(t);
  }
  /** matchComplexity(given, expected) → true, false or null (nothing typed). */
  function matchComplexity(given, expected) {
    const g = normComplexity(given);
    if (!g) return null;
    return listOf(expected).some(e => normComplexity(e) === g);
  }
  /** A recorded value as Java would print it (maps {k=v}, sets and arrays [a, b], chars 'a' when char is set). */
  function fmtValue(v, opt) {
    const W = DSA.widgets;
    if (W && W._h && W._h.fmt) return W._h.fmt(v, opt);
    if (v === null || v === undefined) return "null";
    if (typeof v === "string") return opt && opt.char ? `'${v}'` : `"${v}"`;
    if (Array.isArray(v)) return "[" + v.map(x => fmtValue(x, opt)).join(", ") + "]";
    if (v && Array.isArray(v.$map)) return "{" + v.$map.map(([k, x]) => (typeof k === "string" ? `"${k}"` : k) + "=" + fmtValue(x)).join(", ") + "}";
    if (v && Array.isArray(v.$set)) return "[" + v.$set.map(x => fmtValue(x)).join(", ") + "]";
    return String(v);
  }
  /** "{0=1, 2=2}", "0:1 2:2" and "0 → 1, 2 → 2" all give "0=1,2=2"; "[1, -1]" and "1 -1" give "1,-1". */
  function seqKey(s) {
    const toks = String(s == null ? "" : s).normalize("NFKC").replace(/[\u2212\u2013]/g, "-").replace(/->|→|:/g, "=").match(/-?[\w.]+|=/g) || [];
    let out = "";
    for (const t of toks) {
      if (t === "=") out += "=";
      else out += (out && !out.endsWith("=") ? "," : "") + t.toLowerCase();
    }
    return out;
  }
  /** matchCell(given, value) → true, false or null: a trace-table cell against a recorded variable. */
  function matchCell(given, v) {
    const raw = String(given == null ? "" : given).trim();
    if (!raw) return null;
    if (typeof v === "number") { const n = asNumber(raw); return n != null && sameNumber(n, v); }
    if (typeof v === "boolean" || v === null || v === undefined) return normText(raw) === String(v == null ? null : v);
    if (typeof v === "string") {
      const t = stripQuotes(raw);
      return t === v || t.trim() === v.trim() || (v === v.toLowerCase() && normText(t) === normText(v));
    }
    return seqKey(raw) === seqKey(fmtValue(v));
  }
  /** Program output as compared: spaces inside each line collapsed, trailing spaces and blank lines at the end ignored. */
  const normOutput = s => String(s == null ? "" : s).replace(/\r\n?/g, "\n").split("\n").map(l => l.replace(/\s+/g, " ").trim()).join("\n").replace(/\n+$/, "").replace(/^\n+/, "");
  function matchOutput(given, expected) {
    const g = normOutput(given);
    if (!g) return null;
    return g === normOutput(expected);
  }
  Object.assign(Q, { normText, editDistance, asNumber, matchText, normCode, matchCode, normComplexity, matchComplexity, fmtValue, seqKey, matchCell, normOutput, matchOutput, stripQuotes });

  // ------------------------------------------------------------ seeded orders (pure)
  /** A shuffled copy of [0 … n-1], seeded; never the identity when n > 1 (so an order task is never already solved). */
  function orderFor(seed, n) {
    const ids = Array.from({ length: n }, (_, i) => i);
    if (n < 2) return ids;
    const r = U().rng ? U().rng(seed) : null;
    let out = r ? r.shuffle(ids) : ids.slice().reverse();
    if (out.every((v, i) => v === i)) out = out.slice(1).concat(out[0]);
    return out;
  }
  /** A seeded shuffle that may keep the identity (for option lists). */
  function shuffled(seed, n) {
    const ids = Array.from({ length: n }, (_, i) => i);
    return U().rng ? U().rng(seed).shuffle(ids) : ids;
  }
  /** The distinct right-hand texts of a match question, in pair order. */
  function matchRights(q) {
    const out = [];
    for (const p of q.pairs || []) if (!out.includes(p[1])) out.push(p[1]);
    return out;
  }
  /**
   * pickInterleaved([{ key, items }], count, seed) → up to count items taken round-robin across
   * the pools (pool order and item order shuffled by the seed), so neighbours come from
   * different pools whenever possible.
   */
  function pickInterleaved(pools, count, seed) {
    const r = U().rng(seed);
    const lists = r.shuffle((pools || []).filter(p => p && p.items && p.items.length)).map(p => ({ key: p.key, items: r.shuffle(p.items) }));
    const out = [];
    for (let round = 0; out.length < count; round++) {
      let added = false;
      for (const l of lists) if (round < l.items.length && out.length < count) { out.push(l.items[round]); added = true; }
      if (!added) break;
    }
    return out;
  }
  Object.assign(Q, { orderFor, shuffled, matchRights, pickInterleaved });

  // ------------------------------------------------------------ checking a question (pure)
  /**
   * check(question, answer) → { answered, ok, … }. Answers: single → option index; multi → option
   * indices; short → text; order → item indices in the learner's order; match → for each pair,
   * the index (into matchRights(q)) of the right-hand text chosen.
   */
  function check(q, a) {
    const t = q && q.type;
    if (t === "single") {
      const i = Number.isInteger(a) ? a : null;
      return { answered: i != null, ok: i != null && !!(q.options[i] && q.options[i].ok) };
    }
    if (t === "multi") {
      const set = new Set(Array.isArray(a) ? a : []);
      const want = (q.options || []).map((o, i) => (o.ok ? i : -1)).filter(i => i >= 0);
      return { answered: set.size > 0, ok: set.size === want.length && want.every(i => set.has(i)) };
    }
    if (t === "short") {
      const v = matchText(a, listOf(q.answers).length ? q.answers : q.answer);
      return { answered: v !== null, ok: v === true };
    }
    if (t === "order") {
      const items = q.items || [];
      const arr = Array.isArray(a) ? a : [];
      const per = items.map((it, i) => arr[i] != null && items[arr[i]] === it);
      return { answered: arr.length === items.length, ok: arr.length === items.length && per.every(Boolean), per };
    }
    if (t === "match") {
      const rights = matchRights(q);
      const arr = Array.isArray(a) ? a : [];
      const per = (q.pairs || []).map((p, i) => arr[i] != null && rights[arr[i]] === p[1]);
      return { answered: arr.some(v => v != null), complete: (q.pairs || []).every((p, i) => arr[i] != null), ok: per.length > 0 && per.every(Boolean), per };
    }
    return { answered: false, ok: false };
  }
  /** The flashcard for a question: { front, back } in plain text. */
  function cardFor(q) {
    const why = q.why ? "\n" + plain(q.why) : "";
    let back = "";
    if (q.type === "single" || q.type === "multi") back = (q.options || []).filter(o => o.ok).map(o => plain(o.t) + (o.why ? ": " + plain(o.why) : "")).join("\n");
    else if (q.type === "short") back = plain(listOf(q.answers)[0] || q.answer || "") + why;
    else if (q.type === "order") back = (q.items || []).map((t, k) => `${k + 1}. ${plain(t)}`).join("\n") + why;
    else if (q.type === "match") back = (q.pairs || []).map(p => `${plain(p[0])} → ${plain(p[1])}`).join("\n") + why;
    return { front: plain(q.q), back: back.trim() || "See the explanation in the quiz." };
  }
  Object.assign(Q, { check, cardFor });

  // ------------------------------------------------------------ which questions a quiz id has
  const MOD_RE = /^m\d\d$/, QUICK_RE = /^(m\d\d-l\d+)\.quick$/, WEEKLY_RE = /^weekly-(\d+)$/;
  /** A question the renderer can show: a known type with the fields that type needs. */
  const validQ = q => {
    if (!q || typeof q !== "object" || !q.q) return false;
    if (q.type === "single" || q.type === "multi") return Array.isArray(q.options) && q.options.length > 1 && q.options.every(o => o && o.t != null);
    if (q.type === "short") return listOf(q.answers).length > 0 || listOf(q.answer).length > 0;
    if (q.type === "order") return Array.isArray(q.items) && q.items.length > 1;
    if (q.type === "match") return Array.isArray(q.pairs) && q.pairs.length > 0 && q.pairs.every(p => Array.isArray(p) && p.length >= 2);
    return false;
  };
  Q.validQuestion = validQ;
  /** Module quiz pools of the modules covered so far (falling back to the modules up to the current one). */
  function weeklyPools() {
    const C = DSA.course;
    if (!C) return [];
    const L = DSA.learn;
    const mods = C.modules();
    let ids = L && L.covered ? Array.from(L.covered().modules) : [];
    if (!ids.length && L && L.currentModule) {
      const cur = L.currentModule();
      const k = cur ? mods.findIndex(m => m.id === cur) : -1;
      ids = mods.slice(0, k + 1).map(m => m.id);
    }
    return ids.map(mid => {
      const mc = C.moduleContent(mid), m = C.module(mid);
      const items = ((mc && mc.quiz) || []).map((q, index) => (validQ(q) ? Object.assign({}, q, { src: { module: mid, index, label: m ? `M${m.num} quiz` : mid } }) : null)).filter(Boolean);
      return { key: mid, items };
    }).filter(p => p.items.length);
  }
  /**
   * resolve(id) → { id, kind: "module" | "quick" | "weekly", title, eyebrow, back, source,
   * questions, hideSource, note } or null for an unknown id. Questions carry src: { module,
   * lesson, index, label }.
   */
  function resolve(id) {
    id = String(id || "");
    const C = DSA.course;
    if (!C) return null;
    let m;
    if (MOD_RE.test(id)) {
      const mod = C.module(id);
      if (!mod) return null;
      const mc = C.moduleContent(id);
      const questions = ((mc && mc.quiz) || []).map((q, index) => (validQ(q) ? Object.assign({}, q, { src: { module: id, index } }) : null)).filter(Boolean);
      return { id, kind: "module", title: `M${mod.num} quiz: ${mod.title}`, eyebrow: `Module ${mod.num} quiz`, back: { href: "#/learn/" + id, label: `M${mod.num} ${mod.title}` }, source: id, questions };
    }
    if ((m = QUICK_RE.exec(id))) {
      const l = C.lesson(m[1]);
      if (!l) return null;
      const questions = ((l.content && l.content.quick) || []).map((q, index) => (validQ(q) ? Object.assign({}, q, { src: { lesson: l.id, module: l.module, index } }) : null)).filter(Boolean);
      return { id, kind: "quick", title: `Quick questions: ${l.num} ${l.title}`, eyebrow: `Lesson ${l.num}`, back: { href: C.link(l.id), label: `Lesson ${l.num} ${l.title}` }, source: l.id, questions };
    }
    if ((m = WEEKLY_RE.exec(id))) {
      const n = +m[1];
      if (n < 1) return null;
      const pools = weeklyPools();
      const questions = pickInterleaved(pools, 10, "weekly-" + n);
      return { id, kind: "weekly", title: `Weekly mixed quiz, week ${n}`, eyebrow: "Weekly mixed quiz", back: { href: "#/practice", label: "Practice" }, source: null, questions, hideSource: true, week: n, modules: pools.map(p => p.key) };
    }
    return null;
  }
  Q.resolve = resolve;
  Q.weeklyPools = weeklyPools;

  // ------------------------------------------------------------ the question renderer (DOM)
  const HOW = {
    single: "Choose one answer.",
    multi: "Choose every answer that applies.",
    short: "Type a short answer. Case and spaces do not matter.",
    order: "Put the items in order with the Up and Down buttons.",
    match: "Match each item on the left with one on the right."
  };
  const icon = (name, o) => (DSA.ui && DSA.ui.icon ? String(DSA.ui.icon(name, o)) : "");
  /** The seeded display order of a question's options or items. */
  const seedOf = (quizId, q, i) => `${quizId}:${(q.src && (q.src.lesson || q.src.module)) || ""}:${q.src && q.src.index != null ? q.src.index : i}`;

  function orderListHTML(name, items, order, opts = {}) {
    return `<ol class="qz-order" data-order="${esc(name)}"${opts.label ? ` aria-label="${esc(opts.label)}"` : ""}>${order.map((k, pos) => `<li class="qz-order-item" data-item="${k}"><span class="qz-order-pos" aria-hidden="true">${pos + 1}</span><span class="qz-order-text">${rich(items[k])}</span><span class="qz-order-btns"><button type="button" class="btn btn-ghost btn-sm btn-icon" data-move="up" aria-label="Move up: ${esc(plain(items[k]))}">${icon("arrow-up")}</button><button type="button" class="btn btn-ghost btn-sm btn-icon" data-move="down" aria-label="Move down: ${esc(plain(items[k]))}">${icon("arrow-down")}</button></span></li>`).join("")}</ol>`;
  }
  /** Moves an order item up or down (DOM), keeps focus on the pressed button and announces the new position. */
  function moveOrderItem(btn) {
    const li = btn.closest(".qz-order-item"), list = li && li.parentElement;
    if (!li || !list) return;
    const up = btn.dataset.move === "up";
    const sib = up ? li.previousElementSibling : li.nextElementSibling;
    if (!sib) { if (DSA.ui) DSA.ui.announce(up ? "Already first." : "Already last."); return; }
    if (up) list.insertBefore(li, sib); else list.insertBefore(sib, li);
    const items = Array.from(list.children);
    items.forEach((x, p) => { const pos = x.querySelector(".qz-order-pos"); if (pos) pos.textContent = String(p + 1); });
    btn.focus();
    if (DSA.ui) DSA.ui.announce(`${plain(li.querySelector(".qz-order-text").textContent)}: position ${items.indexOf(li) + 1} of ${items.length}.`);
    list.dispatchEvent(new CustomEvent("orderchange", { bubbles: true }));
  }
  const orderValue = list => Array.from(list.querySelectorAll(".qz-order-item")).map(li => +li.dataset.item);
  Object.assign(Q, { orderListHTML, moveOrderItem, orderValue });

  function controlsHTML(q, i, uid, quizId, restore) {
    const name = `${uid}-q${i}`;
    if (q.type === "single" || q.type === "multi") {
      const order = shuffled(seedOf(quizId, q, i), q.options.length);
      const chosen = new Set(q.type === "single" ? (Number.isInteger(restore) ? [restore] : []) : Array.isArray(restore) ? restore : []);
      const type = q.type === "single" ? "radio" : "checkbox";
      return `<div class="qz-opts">${order.map(k => `<label class="qz-opt" data-opt="${k}"><input type="${type}" name="${esc(name)}" value="${k}"${chosen.has(k) ? " checked" : ""}><span class="qz-opt-t">${rich(q.options[k].t)}</span></label>`).join("")}</div>`;
    }
    if (q.type === "short") {
      return `<div class="qz-short-wrap"><label class="label" for="${esc(name)}-a">Your answer</label><input class="input qz-short" id="${esc(name)}-a" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(typeof restore === "string" ? restore : "")}" data-testid="quiz-short-${i}"></div>`;
    }
    if (q.type === "order") {
      const valid = Array.isArray(restore) && restore.length === q.items.length && restore.every(k => Number.isInteger(k) && k >= 0 && k < q.items.length);
      return orderListHTML(name, q.items, valid ? restore : orderFor(seedOf(quizId, q, i), q.items.length), { label: "Items to order" });
    }
    if (q.type === "match") {
      const rights = matchRights(q);
      const order = shuffled(seedOf(quizId, q, i) + ":r", rights.length);
      return `<div class="qz-match">${q.pairs.map((p, k) => {
        const sid = `${name}-m${k}`;
        const cur = Array.isArray(restore) ? restore[k] : null;
        return `<div class="qz-match-row" data-pair="${k}"><label class="qz-match-left" for="${esc(sid)}">${rich(p[0])}</label><div class="select-wrap qz-match-sel"><select class="select" id="${esc(sid)}" data-pair="${k}"><option value="">Choose…</option>${order.map(r => `<option value="${r}"${cur === r ? " selected" : ""}>${esc(plain(rights[r]))}</option>`).join("")}</select>${icon("chevron")}</div></div>`;
      }).join("")}</div>`;
    }
    return "";
  }

  function readAnswer(fs, q) {
    if (q.type === "single") { const r = fs.querySelector("input[type=radio]:checked"); return r ? +r.value : null; }
    if (q.type === "multi") return Array.from(fs.querySelectorAll("input[type=checkbox]:checked")).map(x => +x.value).sort((a, b) => a - b);
    if (q.type === "short") { const t = fs.querySelector(".qz-short"); return t ? t.value.trim().slice(0, 300) : ""; }
    if (q.type === "order") { const l = fs.querySelector(".qz-order"); return l ? orderValue(l) : []; }
    if (q.type === "match") return Array.from(fs.querySelectorAll("select[data-pair]")).map(s => (s.value === "" ? null : +s.value));
    return null;
  }

  function feedbackHTML(q, a, res, i, opts) {
    const verdict = !res.answered ? ["is-wrong", "x-circle", "Not answered"] : res.ok ? ["is-right", "check-circle", "Right"] : ["is-wrong", "x-circle", "Not quite"];
    let body = "";
    if (q.type === "single" || q.type === "multi") {
      const chosen = new Set(q.type === "single" ? (Number.isInteger(a) ? [a] : []) : a || []);
      const order = shuffled(seedOf(opts.id, q, i), q.options.length);
      body = `<ul class="qz-why">${order.map(k => { const op = q.options[k]; return `<li class="${op.ok ? "is-ok" : "is-no"}${chosen.has(k) ? " is-chosen" : ""}"><p class="qz-why-head">${icon(op.ok ? "check" : "x")}<span class="qz-why-tag">${op.ok ? "Right answer" : "Wrong answer"}${chosen.has(k) ? " · your choice" : ""}</span></p><p class="qz-why-t">${rich(op.t)}</p>${op.why ? `<p class="qz-why-x">${rich(op.why)}</p>` : ""}</li>`; }).join("")}</ul>`;
    } else if (q.type === "short") {
      const acc = listOf(q.answers).length ? listOf(q.answers) : listOf(q.answer);
      body = `<p class="qz-fb-line"><b>Accepted answer:</b> <code>${esc(acc[0] || "")}</code>${acc.length > 1 ? ` <span class="muted small">(also accepted: ${acc.slice(1).map(x => `<code>${esc(x)}</code>`).join(", ")})</span>` : ""}</p>${res.answered ? `<p class="qz-fb-line"><b>You wrote:</b> <code>${esc(a)}</code></p>` : ""}${q.why ? `<p class="qz-fb-why">${rich(q.why)}</p>` : ""}`;
    } else if (q.type === "order") {
      body = `<p class="qz-fb-line"><b>The right order:</b></p><ol class="qz-fb-order">${q.items.map(t => `<li>${rich(t)}</li>`).join("")}</ol>${q.why ? `<p class="qz-fb-why">${rich(q.why)}</p>` : ""}`;
    } else if (q.type === "match") {
      const rights = matchRights(q);
      body = `<ul class="qz-fb-match">${q.pairs.map((p, k) => `<li class="${res.per[k] ? "is-ok" : "is-no"}">${icon(res.per[k] ? "check" : "x")}<span>${rich(p[0])} ${icon("arrow-right")}<span class="sr-only">matches</span> <b>${rich(p[1])}</b>${res.per[k] ? "" : a && a[k] != null ? ` <span class="muted">(you chose ${esc(plain(rights[a[k]]))})</span>` : ` <span class="muted">(no choice)</span>`}</span></li>`).join("")}</ul>${q.why ? `<p class="qz-fb-why">${rich(q.why)}</p>` : ""}`;
    }
    const src = opts.hideSource && q.src && q.src.label ? `<p class="qz-src-after">${icon("learn")}<span>From the ${esc(q.src.label)}${q.src.module && DSA.course ? `: <a href="#/learn/${esc(q.src.module)}">${esc(DSA.course.label(q.src.module))}</a>` : ""}</span></p>` : "";
    const card = !res.ok && opts.cards !== false ? `<p class="btn-row qz-card-row"><button type="button" class="btn btn-secondary btn-sm" data-act="qz-card" data-qi="${i}" data-testid="quiz-card-${i}">${icon("plus")}<span>Make a card</span></button></p>` : "";
    return `<p class="qz-verdict ${verdict[0]}">${icon(verdict[1])}<span>${verdict[2]}</span></p>${body}${src}${card}`;
  }

  /**
   * mount(container, { id, questions, indices, inline, headingLevel, hideSource, restore, record,
   *   retry, source, onSubmit(result), onRetry(wrong), onRestart(), backHref, backLabel, submitLabel })
   * Renders the questions as one form; "Check my answers" reveals every explanation, saves the
   * attempt to state.quizzes[id] (unless record is false) and offers Retry incorrect and Make a
   * card. restore: { answers: { [index]: answer } } shows a committed attempt (read-only).
   * Returns { el, destroy() }.
   */
  Q.mount = function (container, o) {
    const ui = DSA.ui, Ut = DSA.util;
    const uid = Ut.uid("qz");
    const qs = o.questions || [];
    const idx = (o.indices && o.indices.length ? o.indices : qs.map((_, i) => i)).filter(i => qs[i]);
    const hl = Math.min(6, Math.max(2, o.headingLevel || 2));
    const restore = o.restore && o.restore.answers ? o.restore.answers : null;
    const ac = new AbortController();
    const signal = ac.signal;
    let t0 = null, submitted = false, results = null;
    const items = idx.map((i, k) => {
      const q = qs[i];
      const src = !o.hideSource && q.src && q.src.label ? `<p class="qz-src">${esc(q.src.label)}</p>` : "";
      return `<fieldset class="qz-q" data-qi="${i}" data-type="${q.type}" data-testid="quiz-q-${i}" id="${uid}-q${i}">
        <legend class="qz-legend"><span class="qz-num">Question ${o.retry ? i + 1 : k + 1}${o.retry ? "" : ` of ${idx.length}`}</span><span class="qz-text">${rich(q.q)}</span></legend>
        ${src}<p class="qz-how" id="${uid}-h${i}">${HOW[q.type] || ""}</p>
        ${controlsHTML(q, i, uid, o.id, restore ? restore[i] : undefined)}
        <div class="qz-fb" data-fb="${i}" data-testid="quiz-fb-${i}" role="group" aria-label="Feedback on question ${o.retry ? i + 1 : k + 1}" hidden></div>
      </fieldset>`;
    }).join("");
    container.innerHTML = `<form class="qz${o.inline ? " qz-inline" : ""}" novalidate data-testid="quiz-form" aria-label="${esc(o.label || "Quiz")}">
      ${o.retry ? `<p class="qz-retry-note">${icon("refresh")}<span>Retry: only the ${idx.length === 1 ? "question you missed" : idx.length + " questions you missed"}.</span></p>` : ""}
      <div class="qz-list">${items}</div>
      <div class="qz-actions"><p class="qz-progress" aria-live="polite" data-progress></p><p class="btn-row mb-0"><button type="submit" class="btn btn-primary" data-testid="quiz-submit">${icon("check")}<span>${esc(o.submitLabel || "Check my answers")}</span></button></p></div>
      <div class="qz-summary" data-summary tabindex="-1" data-testid="quiz-result" hidden></div>
    </form>`;
    const form = container.querySelector("form");
    const progress = form.querySelector("[data-progress]");
    const fsOf = i => form.querySelector(`fieldset[data-qi="${i}"]`);
    function answeredCount() { return idx.filter(i => check(qs[i], readAnswer(fsOf(i), qs[i])).answered || qs[i].type === "order").length; }
    function paintProgress() { if (!submitted) progress.textContent = `${answeredCount()} of ${idx.length} answered`; }
    const start = () => { if (t0 == null) t0 = Date.now(); };
    form.addEventListener("focusin", start, { signal });
    form.addEventListener("pointerdown", start, { signal });
    form.addEventListener("change", paintProgress, { signal });
    form.addEventListener("input", paintProgress, { signal });
    form.addEventListener("orderchange", paintProgress, { signal });
    form.addEventListener("click", e => {
      const mv = e.target.closest("[data-move]");
      if (mv && form.contains(mv)) { if (!submitted) { start(); moveOrderItem(mv); } return; }
      const c = e.target.closest("[data-act]");
      if (!c || !form.contains(c)) return;
      const act = c.dataset.act;
      if (act === "qz-card") {
        const q = qs[+c.dataset.qi];
        const card = cardFor(q);
        const src = o.source || (q.src && (q.src.lesson || q.src.module)) || null;
        try {
          const made = DSA.learn && DSA.learn.makeCardOnce ? DSA.learn.makeCardOnce(Object.assign(card, { source: src })) : { id: DSA.sched.makeCard(Object.assign(card, { source: src })), existed: false };
          c.disabled = true;
          c.innerHTML = `${icon("check")}<span>${made.existed ? "Already in your deck" : "Card added"}</span>`;
          ui.announce(made.existed ? "This card is already in your deck." : "Card added to your review deck. It is due tomorrow.");
        } catch (err) { ui.toast("The card could not be made: " + err.message, "bad"); }
      } else if (act === "qz-retry") { if (o.onRetry) o.onRetry(results.wrong.slice()); }
      else if (act === "qz-restart") { if (o.onRestart) o.onRestart(); }
    }, { signal });
    form.addEventListener("submit", e => {
      e.preventDefault();
      if (submitted) return;
      const unanswered = idx.filter(i => !check(qs[i], readAnswer(fsOf(i), qs[i])).answered && qs[i].type !== "order");
      if (unanswered.length && !form.dataset.confirmed) {
        form.dataset.confirmed = "1";
        progress.textContent = `${unanswered.length === 1 ? "One question is" : unanswered.length + " questions are"} not answered yet (${unanswered.map(i => "question " + (o.retry ? i + 1 : idx.indexOf(i) + 1)).join(", ")}). Press Check again to check anyway.`;
        const first = fsOf(unanswered[0]).querySelector("input, select, button");
        if (first) first.focus();
        return;
      }
      finish(true);
    }, { signal });

    function finish(save) {
      submitted = true;
      const answers = {};
      const wrong = [];
      for (const i of idx) {
        const fs = fsOf(i), q = qs[i];
        const a = readAnswer(fs, q);
        const res = check(q, a);
        answers[i] = a;
        if (!res.ok) wrong.push(i);
        fs.classList.add(res.ok ? "is-right" : "is-wrong");
        const fb = fs.querySelector("[data-fb]");
        fb.innerHTML = feedbackHTML(q, a, res, i, o);
        fb.hidden = false;
        if (q.type === "order") {
          fs.querySelectorAll(".qz-order-item").forEach((li, p) => {
            const okHere = res.per && res.per[p];
            li.classList.add(okHere ? "is-ok" : "is-no");
            li.insertAdjacentHTML("beforeend", `<span class="qz-order-mark">${icon(okHere ? "check" : "x")}<span class="sr-only">${okHere ? "in the right place" : "in the wrong place"}</span></span>`);
          });
        }
        if (q.type === "match") fs.querySelectorAll(".qz-match-row").forEach((row, k) => row.classList.add(res.per[k] ? "is-ok" : "is-no"));
        fs.querySelectorAll("input, select").forEach(x => { x.disabled = true; });
        fs.querySelectorAll("[data-move]").forEach(x => { x.hidden = true; });
      }
      const score = idx.length - wrong.length;
      const seconds = t0 == null ? 0 : Math.max(1, Math.round((Date.now() - t0) / 1000));
      results = { score, total: idx.length, seconds, wrong, answers, retry: !!o.retry };
      if (save && o.record !== false && o.id) {
        const entry = { at: new Date().toISOString(), score, total: idx.length, seconds, wrong };
        if (o.retry) entry.retry = true;
        DSA.store.update(d => {
          const list = Array.isArray(d.quizzes[o.id]) ? d.quizzes[o.id] : (d.quizzes[o.id] = []);
          list.push(entry);
          if (list.length > 40) list.splice(0, list.length - 40);
        }, { reason: "quiz" });
      }
      form.querySelector(".qz-actions").hidden = true;
      const sum = form.querySelector("[data-summary]");
      const pctv = Ut.pct(score, idx.length);
      const time = seconds ? (seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`) : "";
      const wrongList = wrong.map(i => `<a href="#${uid}-q${i}">${o.retry ? i + 1 : idx.indexOf(i) + 1}</a>`).join(", ");
      sum.innerHTML = `<h${hl} class="qz-summary-title" data-testid="quiz-score">${icon(score === idx.length ? "check-circle" : "info")}<span>${o.retry ? "Retry: " : ""}${score} of ${idx.length} right (${pctv}%)</span></h${hl}>
        <p class="qz-summary-meta">${time && save ? `Time taken: ${time}. ` : ""}${wrong.length ? `To look at again: question${wrong.length === 1 ? "" : "s"} ${wrongList}.` : "Every answer is right."}${save && o.record !== false ? " Saved to your progress." : ""}</p>
        <p class="btn-row mb-0">${wrong.length && o.onRetry ? `<button type="button" class="btn btn-primary" data-act="qz-retry" data-testid="quiz-retry">${icon("refresh")}<span>Retry incorrect (${wrong.length})</span></button>` : ""}${o.onRestart ? `<button type="button" class="btn btn-secondary" data-act="qz-restart" data-testid="quiz-restart">${icon("reset")}<span>${o.restartLabel || "Start again"}</span></button>` : ""}${o.backHref ? `<a class="btn btn-ghost" href="${esc(o.backHref)}">${esc(o.backLabel || "Back")}</a>` : ""}</p>`;
      sum.hidden = false;
      if (DSA.ui && DSA.ui.enhance) DSA.ui.enhance(form);
      if (save) {
        sum.focus({ preventScroll: false });
        ui.announce(`${score} of ${idx.length} right.`);
        if (o.onSubmit) o.onSubmit(results);
      }
    }
    if (restore) finish(false); else paintProgress();
    return { el: form, destroy() { ac.abort(); }, results: () => results };
  };

  // ------------------------------------------------------------ the #/quiz screen
  function lastText(id) {
    const list = ((DSA.store.data.quizzes || {})[id] || []).filter(x => x && !x.retry);
    if (!list.length) return null;
    const last = list[list.length - 1];
    const best = list.reduce((b, x) => (x.total && x.score / x.total > b.score / b.total ? x : b), list[0]);
    return { last, best, n: list.length };
  }
  Q.lastAttempt = lastText;

  function renderIndex(root, ctx) {
    const U2 = DSA.util, ui = DSA.ui, { html } = U2;
    const L = DSA.learn;
    const n = L && L.weekNo ? L.weekNo() : 1;
    const mods = DSA.course.modules().filter(m => { const mc = DSA.course.moduleContent(m.id); return mc && (mc.quiz || []).length; });
    const weekly = resolve("weekly-" + n);
    root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Practice", href: "#/practice" }, { label: "Quizzes" }], title: "Quizzes", lead: "Module quizzes, each lesson's quick questions and a weekly mixed quiz that interleaves the modules you have covered." })}
      <section class="section" aria-labelledby="qi-w"><h2 id="qi-w">This week</h2>
        ${weekly && weekly.questions.length ? ui.card({ level: 3, title: weekly.title, href: "#/quiz/weekly-" + n, body: html`<p class="mb-0">${weekly.questions.length} questions from ${U2.plural(weekly.modules.length, "module")}. The module of each question stays hidden until you check your answers.</p>` })
          : ui.empty({ icon: "practice", title: "No mixed quiz yet", msg: "The weekly quiz draws on the quizzes of the modules you have covered. None of them has a quiz in this build yet." })}
      </section>
      <section class="section" aria-labelledby="qi-m"><h2 id="qi-m">Module quizzes</h2>
        ${mods.length ? html`<ul class="list-rows qz-index">${mods.map(m => { const t = lastText(m.id); return html`<li><a href="#/quiz/${m.id}" class="grow"><b>M${m.num}</b> ${m.title}</a><span class="muted small">${U2.plural(DSA.course.moduleContent(m.id).quiz.length, "question")}${t ? ` · last ${t.last.score}/${t.last.total}` : ""}</span></li>`; })}</ul>`
          : ui.empty({ icon: "learn", title: "No module quizzes in this build yet", msg: "Each module ends with a quiz of 10–15 questions. They appear here as the modules are written." })}
      </section>`);
  }

  function renderQuiz(root, args, ctx) {
    const U2 = DSA.util, ui = DSA.ui, { html } = U2;
    const id = args[0];
    if (!id) return renderIndex(root, ctx);
    const spec = resolve(id);
    if (!spec) {
      root.innerHTML = String(html`${ui.pageHead({ crumbs: [{ label: "Practice", href: "#/practice" }, { label: "Quiz not found" }], title: "Quiz not found", lead: html`There is no quiz with the id <code>${id}</code>.` })}
        ${ui.empty({ icon: "practice", level: 2, title: "Try the quiz list", actions: html`<a class="btn btn-primary" href="#/quiz">All quizzes</a>` })}`);
      ctx.title("Quiz not found");
      return;
    }
    const crumbs = spec.kind === "weekly" ? [{ label: "Practice", href: "#/practice" }, { label: "Quizzes", href: "#/quiz" }, { label: `Week ${spec.week}` }]
      : [{ label: "Learn", href: "#/learn" }, { label: spec.back.label, href: spec.back.href }, { label: spec.kind === "quick" ? "Quick questions" : "Quiz" }];
    const t = lastText(spec.id);
    const lead = spec.kind === "weekly" ? `Ten questions interleaved from the quizzes of the modules you have covered, the same set for everyone in week ${spec.week}. Mixing topics is harder than one topic at a time, and it is what makes the knowledge usable in an interview.`
      : spec.kind === "quick" ? "The lesson's three quick questions. Answer from memory first; checking shows why each option is right or wrong."
      : "Answer every question, then check. Each option has an explanation, and you can retry the ones you missed or turn them into flashcards.";
    if (!spec.questions.length) {
      root.innerHTML = String(html`${ui.pageHead({ crumbs, eyebrow: spec.eyebrow, title: spec.title })}
        ${ui.empty({ icon: "practice", level: 2, title: spec.kind === "weekly" ? "No questions to mix yet" : "This quiz is not in this build yet", msg: spec.kind === "weekly" ? "The weekly quiz draws on the quizzes of the modules you have covered, and none of them has a quiz in this build yet." : "Its questions are written with the module's content.", actions: html`<a class="btn btn-secondary" href="${spec.back.href}">${spec.back.label}</a>` })}`);
      ctx.title(spec.title);
      return;
    }
    root.innerHTML = String(html`<div class="qz-page" data-testid="quiz-page" data-quiz="${spec.id}">
      ${ui.pageHead({ crumbs, eyebrow: spec.eyebrow, title: spec.title, lead })}
      <p class="qz-meta cluster">${ui.badge(U2.plural(spec.questions.length, "question"), "neutral", { icon: "help" })}${t ? ui.badge(`Last: ${t.last.score}/${t.last.total}`, "info", { icon: "clock" }) : ""}${t && t.n > 1 ? ui.badge(`Best: ${t.best.score}/${t.best.total}`, "ok", { icon: "star" }) : ""}${spec.hideSource ? ui.badge("Modules hidden until checked", "accent", { icon: "eye" }) : ""}</p>
      <div data-quiz-slot></div></div>`);
    const slot = root.querySelector("[data-quiz-slot]");
    let handle = null;
    const mountWith = (indices, retry) => {
      if (handle) handle.destroy();
      handle = Q.mount(slot, {
        id: spec.id, questions: spec.questions, indices, retry, hideSource: !!spec.hideSource, source: spec.source,
        label: spec.title, headingLevel: 2, backHref: spec.back.href, backLabel: spec.kind === "weekly" ? "Back to Practice" : spec.kind === "quick" ? "Back to the lesson" : "Back to the module",
        onRetry: wrong => { mountWith(wrong, true); focusFirst(); },
        onRestart: () => { mountWith(null, false); focusFirst(); },
        onSubmit: res => {
          if (spec.kind === "quick" && !retry) {
            DSA.store.update(d => {
              const r = (d.lessons[spec.source] = d.lessons[spec.source] || {});
              r.quick = {};
              for (const [i, a] of Object.entries(res.answers)) r.quick[i] = { a, ok: check(spec.questions[i], a).ok };
            }, { reason: "lesson" });
          }
        }
      });
      DSA.ui.enhance(slot);
    };
    const focusFirst = () => { const f = slot.querySelector("fieldset input, fieldset select, fieldset button"); if (f) f.focus(); };
    mountWith(null, false);
    ctx.title(spec.title);
    return () => { if (handle) handle.destroy(); };
  }

  if (DSA.router && typeof DSA.router.register === "function") {
    DSA.router.register("quiz", renderQuiz, { nav: "practice", title: args => (args[0] ? "Quiz" : "Quizzes") });
  }
})();
