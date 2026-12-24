/* problem-kit.js · shared parts of the problem page (problem.js and problem-*.js):
 * the modes, the time ladder per mode, the attempt in progress (state.problems[pid].live),
 * formatting of test inputs and outputs, separating tests, the harness generator and small
 * view helpers. Everything hangs off DSA.problemPage (internal to these screens). */
(function () {
  "use strict";
  const DSA = window.DSA, U = DSA.util, ui = DSA.ui;
  const { html, raw } = U;
  const K = (DSA.problemPage = DSA.problemPage || {});

  // ------------------------------------------------------------ modes (#/problem/<pid>/<mode>/<sessionId>)
  const MODES = {
    practice: { label: "Practice", icon: "practice", text: "One problem on the time ladder. The clock keeps running if you reload the page." },
    guided: { label: "Guided first problem", icon: "learn", ladder: "guided", worked: true, text: "Hint 1 and the first solution step are shown as a worked start. Finish the rest yourself and ask for more help only when you need it." },
    warmup: { label: "Warm-up", icon: "timer", ladder: "warmup", text: "An unguided warm-up: a 15-minute cap and one hint at 10 minutes." },
    weekly: { label: "Weekly session", icon: "calendar", hide: true, text: "The pattern stays hidden until you submit, because choosing the technique is the skill being tested." },
    oa: { label: "OA simulation", icon: "shield", hide: true, noPause: true, noPaste: true, integrity: true, oa: true, ladder: "oa", text: "OA conditions: the clock cannot be paused, paste is blocked, there are no hints, and the harness does not show hidden inputs. Partial scores count." },
    mock: { label: "Mock interview", icon: "interview", hide: true, noPause: true, noPaste: true, integrity: true, text: "Think aloud as you work. The clock cannot be paused and paste is blocked." },
    checkpoint: { label: "Checkpoint", icon: "check-circle", hide: true, text: "A timed problem. The pattern stays hidden until you submit." },
    idea: { label: "Idea retry", icon: "tip", hide: true, retry: "idea", text: "About 3 minutes: from the statement alone, state the pattern, the invariant or DP state and the complexity, then compare with your insight card." },
    code: { label: "Code retry", icon: "code", hide: true, retry: "code", ladder: "code", text: "About 12–15 minutes: a blank editor, then the harness. Hints are there if you ask, and asking is logged." }
  };
  K.MODES = MODES;
  K.mode = m => (MODES[m] ? m : "practice");

  /** True when the pattern labels stay hidden until the attempt is submitted. */
  K.hidesPatterns = (mode, sessionId) => {
    if (MODES[mode] && MODES[mode].hide) return true;
    if (mode === "practice" && sessionId) {
      const s = DSA.course.session(sessionId);
      return !!(s && /unnamed|choose the technique/i.test(s.title || ""));
    }
    return false;
  };

  // ------------------------------------------------------------ the time ladder
  const DEFAULT_LADDER = { hint1: 20, hint2: 28, idea: 33, solution: 40, cap: 60, weekdayStop: 40 };
  K.timeLadder = () => Object.assign({}, DEFAULT_LADDER, DSA.C && DSA.C.taxonomy && DSA.C.taxonomy.timeLadder);
  K.isWeekday = date => !["sat", "sun"].includes(U.dayKey(date || U.todayISO()));
  /**
   * The ladder for a mode on a day: { offers: [{ level, at }], stop (minutes or null), start
   * (hint level given at the start), maxLevel (highest level during the attempt), pause, ask }.
   */
  K.ladderFor = (mode, weekday) => {
    const T = K.timeLadder();
    const M = MODES[mode] || MODES.practice;
    const standardStop = weekday ? T.weekdayStop : T.cap;
    const standard = { offers: [{ level: 1, at: T.hint1 }, { level: 2, at: T.hint2 }, { level: 3, at: T.idea }, { level: 4, at: T.solution }], stop: standardStop, start: 0, maxLevel: 4, ask: true };
    let L;
    if (M.ladder === "warmup") L = { offers: [{ level: 1, at: 10 }], stop: 15, start: 0, maxLevel: 1, ask: true };
    else if (M.ladder === "guided") L = { offers: [], stop: standardStop, start: 1, maxLevel: 4, ask: true };
    else if (M.ladder === "oa") L = { offers: [], stop: T.cap, start: 0, maxLevel: 0, ask: false };
    else if (M.ladder === "code") L = { offers: [], stop: null, target: 15, start: 0, maxLevel: 4, ask: true };
    else L = standard;
    L.pause = !M.noPause;
    return L;
  };
  K.LEVEL_NAMES = ["No help", "Hint 1", "Hint 2", "The key idea", "The full solution"];
  K.levelLabel = n => {
    const hl = (DSA.C.taxonomy && DSA.C.taxonomy.hintLevels) || [];
    const f = hl.find(h => h.level === n);
    return f ? f.label : K.LEVEL_NAMES[n] || String(n);
  };

  // ------------------------------------------------------------ the attempt in progress
  const rec = pid => (DSA.store.data.problems || {})[pid] || {};
  K.rec = rec;
  K.live = pid => rec(pid).live || null;
  /** Mutates state.problems[pid] (and its live attempt) in one store update. */
  K.updateRec = (pid, fn, reason) => DSA.store.update(d => { const r = (d.problems[pid] = d.problems[pid] || {}); return fn(r, d); }, { reason: reason || "problem" });
  /** Milliseconds of attempt time (pauses excluded) at `now`. */
  K.elapsedMs = (live, now) => {
    if (!live || !live.started) return 0;
    const t = live.stopped || now || Date.now();
    const pausedNow = live.pausedAt && !live.stopped ? t - live.pausedAt : 0;
    return Math.max(0, t - live.started - (live.paused || 0) - pausedNow);
  };
  K.newLive = (o = {}) => {
    const now = Date.now();
    const date = U.todayISO();
    const weekday = K.isWeekday(date);
    const L = K.ladderFor(o.mode, weekday);
    return {
      id: U.uid("att"), mode: o.mode || "practice", session: o.session || null, retry: o.retry || null, date, weekday,
      started: now, paused: 0, pausedAt: null, stopped: null, stopReason: null,
      level: L.start || 0, ladder: L.start ? [{ level: L.start, min: 0, stage: null, given: true }] : [], announced: [], result: null
    };
  };

  // ------------------------------------------------------------ harness
  let H = null, HC = null;
  K.harness = () => {
    if (!H || HC !== DSA.C) { H = window.HarnessCore.create(DSA.C.templates); HC = DSA.C; }
    return H;
  };
  K.ready = p => !!(p && p.ready && p.harness);
  K.expectedTotal = p => {
    const h = p.harness;
    if (!h) return 0;
    if (h.kind === "stdin") return (h.stdin.tests || []).length + (h.stdin.hidden || []).length + (h.stdin.perf || []).length;
    return (h.tests || []).length + (h.hidden || []).length + (h.perf || []).length;
  };
  /** The test groups in suite order: [{ kind: "visible" | "hidden" | "perf", n, label }]. */
  K.suiteTests = p => {
    const h = p.harness || {};
    const s = h.kind === "stdin" ? h.stdin || {} : h;
    const out = [];
    (s.tests || []).forEach((t, i) => out.push({ kind: "visible", n: out.length + 1, label: t.n || `Visible test ${i + 1}`, test: t }));
    (s.hidden || []).forEach((t, i) => out.push({ kind: "hidden", n: out.length + 1, label: t.n || `Hidden test ${i + 1}`, test: t }));
    (s.perf || []).forEach((t, i) => out.push({ kind: "perf", n: out.length + 1, label: t.n || `Performance test ${i + 1}`, test: t }));
    return out;
  };
  K.stub = p => (p.harness && p.harness.stub) || (p.harness && p.harness.kind === "stdin" ? "public class Main {\n    public static void main(String[] args) throws Exception {\n    }\n}\n" : "class Solution {\n}\n");
  K.fileName = p => (p.harness && p.harness.kind === "stdin" ? "Main.java" : "Solution.java");

  // ------------------------------------------------------------ formatting
  /** Compact, readable JSON: [1, 2, 3], {"a": 1}. */
  function fmtValue(v) {
    if (v === undefined) return "";
    if (v === null || typeof v !== "object") return typeof v === "string" ? JSON.stringify(v) : String(v);
    if (Array.isArray(v)) return "[" + v.map(fmtValue).join(", ") + "]";
    return "{" + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + fmtValue(x)).join(", ") + "}";
  }
  K.fmtValue = fmtValue;
  const clip = (s, n) => (s.length > n ? s.slice(0, n) + ` … (${U.fmtNum(s.length - n)} more characters)` : s);
  K.clip = clip;
  /** A test's input as text: "nums = [1, 2], k = 3", design calls, or standard input. */
  K.fmtInput = (p, t, max = 700) => {
    const h = p.harness || {};
    if (!t) return "";
    if (t.in != null) return clip(String(t.in), max);
    if (t.ops) return clip(t.ops.map((op, i) => `${op}(${((t.a || [])[i] || []).map(fmtValue).join(", ")})`).join(", "), max);
    const params = h.params || [];
    const a = t.a || [];
    return clip(a.map((v, i) => (params[i] ? `${params[i]} = ` : "") + fmtValue(v)).join(", "), max);
  };
  /** A recorded output ("[1,2]", "<TLE>", "<ERROR …>") as readable text. */
  K.fmtOutput = (s, max = 400) => {
    if (s == null) return "";
    const str = String(s);
    if (str === "<TLE>") return "Time limit exceeded";
    const err = /^<ERROR\s+([\s\S]*)>$/.exec(str);
    if (err) return clip("Threw " + err[1], max);
    const j = U.parseJSON(str);
    return clip(j.ok && typeof j.value === "object" && j.value !== null ? fmtValue(j.value) : str, max);
  };
  /** The separating test of a wrong version: { kind, label, input, expected, limit }. */
  K.separatingTest = (p, w) => {
    const h = p.harness || {};
    const stdin = h.kind === "stdin";
    if (w.perf) {
      const list = stdin ? (h.stdin && h.stdin.perf) || [] : h.perf || [];
      const t = list[w.perf - 1] || {};
      return { kind: "perf", label: `Performance test ${w.perf}`, input: t.n || "a large generated input", limitMs: t.lim || (stdin ? (h.stdin.limitS || 3) * 1000 : h.limitMs || 3000) };
    }
    if (w.test) return { kind: "test", label: w.test.n || "", input: K.fmtInput(p, w.test), expected: w.test.e !== undefined ? fmtValue(w.test.e) : null, raw: !!w.test.in };
    if (w.testIndex) {
      const all = stdin ? [...((h.stdin && h.stdin.tests) || []), ...((h.stdin && h.stdin.hidden) || [])] : [...(h.tests || []), ...(h.hidden || [])];
      const t = all[w.testIndex - 1];
      if (!t) return null;
      return { kind: stdin ? "stdin" : "test", label: `Test ${w.testIndex}${t.n ? ": " + t.n : ""}`, input: K.fmtInput(p, t), expected: stdin ? clip(String(t.out || ""), 700) : t.e !== undefined ? fmtValue(t.e) : null, raw: stdin };
    }
    return null;
  };

  // ------------------------------------------------------------ view helpers
  const STATUS = {
    new: { label: "New", tone: "neutral", icon: null },
    attempted: { label: "Attempted", tone: "warn", icon: "clock" },
    solved: { label: "Solved", tone: "ok", icon: "check" },
    mastered: { label: "Mastered", tone: "solid", icon: "star" }
  };
  K.STATUS = STATUS;
  K.statusBadge = st => { const s = STATUS[st] || STATUS.new; return ui.badge(s.label, s.tone, { icon: s.icon }); };
  K.retryText = (r, today) => {
    if (!r) return "";
    const kind = r.kind === "code" ? "Code retry" : "Idea retry";
    const n = U.diffDays(today || U.todayISO(), r.due);
    return n < 0 ? `${kind} overdue since ${U.fmtShort(r.due)}` : n === 0 ? `${kind} due today` : `${kind} ${U.relDay(r.due, today)} (${U.fmtShort(r.due)})`;
  };
  K.defectLabel = id => { const x = ((DSA.C.taxonomy && DSA.C.taxonomy.defects) || []).find(d => d.id === id); return x ? x.label : id || "None"; };
  K.stages = () => (DSA.C.taxonomy && DSA.C.taxonomy.stages) || [];
  K.stageLabel = id => { const s = K.stages().find(x => x.id === id); return s ? s.label : id; };
  K.patternChips = (p, opts = {}) => html`${(p.patterns || []).map(id => ui.chip(DSA.course.patternName(id), { href: "#/problems?pattern=" + encodeURIComponent(id) }))}`;
  K.sessionLink = sid => {
    if (!sid) return null;
    const s = DSA.course.session(sid);
    return s ? { href: "#/session/" + encodeURIComponent(sid), label: s.kind === "lesson" ? `Lesson ${s.num} ${s.title}` : s.title } : null;
  };
  K.integrity = () => ui.callout("warn", html`<p class="mb-0">Unapproved tools, including AI assistants, can disqualify a candidate in a real online assessment or interview. Practise without them: it is the only way to know what you can really do.</p>`, { title: "Integrity", icon: "shield" });
  /** Attempts of a problem, optionally only those of one mode and session. */
  K.attemptsOf = (pid, mode, sessionId) => (DSA.store.data.attempts || []).filter(a => a && a.problem === pid && (!mode || (a.mode === mode && (a.sessionId || null) === (sessionId || null))));
  K.minutes = ms => Math.max(0, Math.round(ms / 60000));
  K.clockText = ms => U.formatClock(Math.floor(ms / 1000));

  /** The notes textarea (#pp-notes): saved to state.notes[pid] as the learner types (shown in #/notes). */
  K.notesValue = pid => { const d = DSA.store.data; return d.notes[pid] || (d.problems[pid] && d.problems[pid].notes) || ""; };
  K.bindNotes = function (root, pid, signal) {
    const ta = root.querySelector("#pp-notes"), status = root.querySelector("[data-notes-status]");
    if (!ta) return () => {};
    const save = U.debounce(() => {
      const text = ta.value.replace(/\s+$/, "");
      DSA.store.update(d => {
        if (text.trim()) d.notes[pid] = text.slice(0, 4000); else delete d.notes[pid];
        if (d.problems[pid] && d.problems[pid].notes) delete d.problems[pid].notes;   // one copy only
      }, { reason: "notes" });
      if (status) status.textContent = text.trim() ? "Saved." : "Notes cleared.";
    }, 500);
    U.on(ta, "input", () => { if (status) status.textContent = "Saving…"; save(); }, { signal });
    signal.addEventListener("abort", () => save.flush());
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") save.flush(); }, { signal });
    return save;
  };
})();
