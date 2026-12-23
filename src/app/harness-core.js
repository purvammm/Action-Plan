/* harness-core.js · shared by the course page (browser) and the build tools (Node.js).
 * Turns a problem's test data into the three downloadable harness types:
 *   1. a single-file method harness  (P0560.java, run with java --source 21 P0560.java)
 *   2. a judge-style package          (Main.java, Checker.java, tests/, run-tests.sh, run-tests.ps1)
 *   3. a single-file stress test       (StressP0560.java: solution, brute force and generator)
 * and checks RESULT lines pasted back into the page. The Java templates are passed in by the
 * caller, so the same code runs in the browser and in tools/run-java.mjs. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HarnessCore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ---------- hashing (identical to the Java side) ----------
  function fnv32(text) {
    let h = 0x811c9dc5;
    for (let k = 0; k < text.length; k++) { h ^= text.charCodeAt(k); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  function checkCode(problem, suite, pattern) {
    return fnv32("dsa-mastery|" + problem + "|" + suite + "|" + pattern).toString(36).padStart(7, "0");
  }
  function hash64(text) {
    let h1 = 0x811c9dc5, h2 = 0x12345678;
    for (let k = 0; k < text.length; k++) { const c = text.charCodeAt(k); h1 ^= c; h1 = Math.imul(h1, 0x01000193); h2 = (Math.imul(31, h2) + c) | 0; }
    return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
  }
  function suiteVersion(h) {
    const basis = JSON.stringify({ k: h.kind, c: h.compare, t: h.tol, r: h.returnArg, m: h.method, x: h.target, v: h.tests, d: h.hidden, p: (h.perf || []).map(p => [p.gen, p.eh, p.e, p.args, p.hash, p.seed]), s: h.stdin ? [h.stdin.tests, h.stdin.hidden, (h.stdin.perf || []).map(p => [p.args, p.hash])] : null });
    return "s" + fnv32(basis).toString(36).padStart(7, "0");
  }

  // ---------- small helpers ----------
  const javaStr = s => JSON.stringify(String(s));
  const fill = (tpl, map) => tpl.replace(/@@([A-Z_]+)@@/g, (m, k) => (k in map ? String(map[k]) : m));
  function splitImports(code) {
    const imports = [], body = [];
    for (const line of String(code || "").split("\n")) {
      if (/^\s*import\s+[\w.*\s]+;\s*$/.test(line)) imports.push(line.trim());
      else if (/^\s*package\s+[\w.]+;\s*$/.test(line)) continue;
      else body.push(line);
    }
    return { imports: imports.join("\n"), body: body.join("\n") };
  }
  // The source launcher accepts only one file; a public top-level class would clash with the file name.
  const stripPublicTopLevel = code => String(code).replace(/^(\s*)public\s+((?:final\s+|abstract\s+)*(?:class|interface|record|enum)\s)/gm, "$1$2");
  const stripTraceLines = code => String(code).split("\n").filter(l => !/\/\/\s*@trace\b/.test(l)).join("\n");

  const HELPERS = {
    ListNode: "class ListNode {\n    int val;\n    ListNode next;\n    ListNode() {}\n    ListNode(int val) { this.val = val; }\n    ListNode(int val, ListNode next) { this.val = val; this.next = next; }\n}",
    TreeNode: "class TreeNode {\n    int val;\n    TreeNode left;\n    TreeNode right;\n    TreeNode() {}\n    TreeNode(int val) { this.val = val; }\n    TreeNode(int val, TreeNode left, TreeNode right) { this.val = val; this.left = left; this.right = right; }\n}"
  };
  function helperCode(h) {
    const parts = [];
    for (const name of h.helpers || []) parts.push(HELPERS[name] || "");
    if (h.helperCode) parts.push(h.helperCode);
    return parts.filter(Boolean).join("\n\n");
  }

  function hookCode(h, forStress) {
    const user = h.hooks || "";
    const has = re => re.test(user);
    const out = [];
    if (!forStress) {
      const perf = h.perf || [];
      // Each performance input has its own seed (its index in the full suite), so a suite that
      // contains only one of them still generates exactly the same input.
      out.push("    static Object[] perf(int which) throws Exception {\n        switch (which) {\n" +
        perf.map((p, i) => `            case ${i}: return perf${i}(new Random(1_000_003L * (${p.seed == null ? i : p.seed} + 1)));\n`).join("") +
        "            default: throw new IllegalArgumentException(\"No performance test \" + which);\n        }\n    }");
      perf.forEach((p, i) => out.push(`    static Object[] perf${i}(Random rnd) throws Exception {\n${indent(p.gen, 8)}\n    }`));
    }
    if (!has(/static\s+Object\[\]\s+adapt\s*\(/)) out.push("    static Object[] adapt(Object[] a) throws Exception { return a; }");
    if (!has(/static\s+Object\s+post\s*\(/)) out.push("    static Object post(Object result, Object[] args) throws Exception { return result; }");
    if (!has(/static\s+boolean\s+check\s*\(/)) out.push("    static boolean check(Object[] args, Object actual, Object expected) throws Exception { return false; }");
    if (!has(/static\s+Object\s+drive\s*\(/)) out.push("    static Object drive(Object[] args) throws Exception { throw new UnsupportedOperationException(\"no driver\"); }");
    if (!has(/static\s+List<\?>\s+designArgs\s*\(/)) out.push("    static List<?> designArgs(String op, List<?> a) throws Exception { return a; }");
    if (user.trim()) out.push(indent(user, 4));
    return out.join("\n\n");
  }
  function indent(code, n) {
    const pad = " ".repeat(n);
    const lines = String(code).replace(/\s+$/, "").split("\n");
    const min = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)[0].length));
    return lines.map(l => (l.trim() ? pad + l.slice(isFinite(min) ? min : 0) : "")).join("\n");
  }

  function testLines(h, opts) {
    const lines = [];
    for (const t of h.tests || []) lines.push(Object.assign({}, h.kind === "design" ? { ops: t.ops, a: t.a } : { a: t.a }, t.e !== undefined ? { e: t.e } : {}, { n: t.n || "" }, t.lim ? { lim: t.lim } : {}));
    for (const t of h.hidden || []) lines.push(Object.assign({}, h.kind === "design" ? { ops: t.ops, a: t.a } : { a: t.a }, t.e !== undefined ? { e: t.e } : {}, { n: t.n || "", h: true }, t.lim ? { lim: t.lim } : {}));
    (h.perf || []).forEach((p, i) => {
      if (!opts.withoutPerf) lines.push(Object.assign({ p: i, n: p.n || "performance", lim: p.lim || 3000 }, p.e !== undefined ? { e: p.e } : p.eh ? { eh: p.eh } : {}));
    });
    return lines.map(o => "        " + javaStr(JSON.stringify(o))).join(",\n");
  }

  function create(templates) {
    const T = templates;

    /** Single-file method harness. code = the learner's code (or the stub). */
    function methodHarness(p, code, opts = {}) {
      const h = p.harness;
      const cls = opts.className || p.id;
      const { imports, body } = splitImports(stripPublicTopLevel(code != null ? code : h.stub));
      const core = T.core.replace(/__HARNESS__/g, cls);
      const text = fill(T.method, {
        FILENAME: cls + ".java", TITLE_COMMENT: (p.source || "") + " " + (p.title || ""), SUITE: h.suite,
        IMPORTS: imports, PROBLEM: p.id, TITLE: String(p.title || "").replace(/["\\]/g, ""), KIND: h.kind,
        TARGET: h.target || "Solution", METHOD: h.method || "", PARAMS: (h.params || []).map(javaStr).join(", "),
        COMPARE: h.compare || "exact", TOL: String(h.tol || 1e-6), RETURN_ARG: String(h.returnArg == null ? -1 : h.returnArg),
        SHOW_HIDDEN: opts.oa ? "false" : "true", LIMIT_MS: String(h.limitMs || 3000),
        TESTS: testLines(h, opts), HOOKS: hookCode(h, false), CORE: core, HELPERS: helperCode(h), SOLUTION: body
      }).replace(/__HARNESS__/g, cls);
      return { name: cls + ".java", content: text };
    }

    /** Single-file stress test (solution, brute force and generator in one file). */
    function stressHarness(p, code, opts = {}) {
      const h = p.harness, s = h.stress;
      if (!s) return null;
      const cls = "Stress" + p.id;
      const a = splitImports(stripPublicTopLevel(code != null ? code : h.stub));
      const b = splitImports(stripPublicTopLevel(s.brute));
      const imports = [...new Set((a.imports + "\n" + b.imports).split("\n").filter(Boolean))].join("\n");
      const text = fill(T.stress, {
        FILENAME: cls + ".java", TITLE_COMMENT: (p.source || "") + " " + (p.title || ""), IMPORTS: imports, PROBLEM: p.id,
        METHOD: h.method, BRUTE_METHOD: s.bruteMethod || h.method, PARAMS: (h.params || []).map(javaStr).join(", "),
        COMPARE: h.compare || "exact", TOL: String(h.tol || 1e-6), RETURN_ARG: String(h.returnArg == null ? -1 : h.returnArg),
        SEED: String(opts.seed || s.seed || 42), TRIALS: String(opts.trials || s.trials || 300), GEN: indent(s.gen, 8),
        HOOKS: hookCode(h, true), CORE: T.core.replace(/__HARNESS__/g, cls), HELPERS: helperCode(h), SOLUTION: a.body, BRUTE: b.body
      }).replace(/__HARNESS__/g, cls);
      return { name: cls + ".java", content: text };
    }

    /** Judge-style package for standard-input problems. Returns a list of {name, content}. */
    function judgePackage(p, code, opts = {}) {
      const h = p.harness, s = h.stdin;
      const files = [];
      const limitS = String(s.limitS || 3);
      const common = { TITLE_COMMENT: (p.source || "") + " " + (p.title || ""), SUITE: h.suite, PROBLEM: p.id, LIMIT_S: limitS };
      files.push({ name: "Main.java", content: code != null ? String(code) : h.stub });
      files.push({ name: "Checker.java", content: fill(T.checker, Object.assign({}, common, {
        COMPARE: s.compare || "tokens", TOL: String(s.tol || 1e-6),
        CUSTOM: s.custom ? indent(s.custom, 4) : "    static boolean custom(String input, String expected, String actual) { return false; }"
      })) });
      if (s.gen) files.push({ name: "Gen.java", content: s.gen });
      let n = 0;
      const num = () => String(++n).padStart(2, "0");
      for (const t of s.tests || []) { const k = num(); files.push({ name: `tests/${k}.in`, content: t.in }); files.push({ name: `tests/${k}.out`, content: t.out }); }
      for (const t of s.hidden || []) { const k = num(); files.push({ name: `tests/${k}.in`, content: t.in }); files.push({ name: `tests/${k}.out`, content: t.out }); }
      for (const t of s.perf || []) { const k = num(); files.push({ name: `tests/${k}.gen`, content: t.args + "\n" }); files.push({ name: `tests/${k}.hash`, content: t.hash + "\n" }); }
      files.push({ name: "run-tests.sh", content: fill(T.sh, common) });
      files.push({ name: "run-tests.ps1", content: fill(T.ps1, common).replace(/\n/g, "\r\n") });
      files.push({ name: "README.txt", content: [
        `${p.source || ""} ${p.title || ""} · judge-style tests (suite ${h.suite})`, "",
        "1. Put your solution in Main.java (class Main, reading standard input).",
        "2. WSL, Linux or macOS:   bash run-tests.sh",
        "   Windows PowerShell:    powershell -ExecutionPolicy Bypass -File run-tests.ps1",
        `3. Each test has a ${limitS} s limit (change it with LIMIT=5 bash run-tests.sh, or -Limit 5).`,
        "4. Paste the RESULT line into the course page.", "",
        "Performance inputs (tests/*.gen) are generated on your machine by Gen.java from a fixed seed.",
        "Their expected outputs are stored as hashes (tests/*.hash), so the files stay small."
      ].join("\n") + "\n" });
      return files;
    }

    return { methodHarness, stressHarness, judgePackage };
  }

  // ---------- RESULT lines ----------
  function parseResult(line) {
    const m = String(line || "").trim().match(/^RESULT\s+(\S+)\s+(\S+)\s+(\d+)\/(\d+)\s+([01]*)\s+([0-9a-z]{7})$/);
    if (!m) return null;
    return { problem: m[1], suite: m[2], passed: +m[3], total: +m[4], pattern: m[5], code: m[6] };
  }
  /** Checks a pasted RESULT line against the problem's current suite. */
  function verifyResult(line, problemId, suite, expectedTotal) {
    const r = parseResult(line);
    if (!r) return { ok: false, reason: "That does not look like a RESULT line. Copy the whole last line the harness printed." };
    if (r.problem !== problemId) return { ok: false, reason: `This line is for ${r.problem}, not ${problemId}.` };
    if (r.suite !== suite) return { ok: false, reason: `This line comes from test suite ${r.suite}; the current suite is ${suite}. Download the harness again and rerun it.` };
    if (r.pattern.length !== r.total || (expectedTotal && r.total !== expectedTotal)) return { ok: false, reason: "The number of tests does not match this suite." };
    const ones = [...r.pattern].filter(c => c === "1").length;
    if (ones !== r.passed) return { ok: false, reason: "The score and the pass pattern disagree." };
    if (checkCode(r.problem, r.suite, r.pattern) !== r.code) return { ok: false, reason: "The check code does not match. Paste the line exactly as printed." };
    return { ok: true, passed: r.passed, total: r.total, pattern: r.pattern, full: r.passed === r.total };
  }

  // ---------- a store-only zip writer ----------
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function utf8(s) { return typeof TextEncoder !== "undefined" ? new TextEncoder().encode(s) : Uint8Array.from(Buffer.from(s, "utf8")); }
  /** files: [{name, content}] → Uint8Array of a .zip (no compression). */
  function zip(files, folder) {
    const parts = [], central = [];
    let offset = 0;
    const d = new Date();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) {
      const name = utf8((folder ? folder + "/" : "") + f.name);
      const data = typeof f.content === "string" ? utf8(f.content) : f.content;
      const crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); local.setUint16(8, 0, true);
      local.setUint16(10, dosTime, true); local.setUint16(12, dosDate, true); local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true); local.setUint32(22, data.length, true); local.setUint16(26, name.length, true); local.setUint16(28, 0, true);
      parts.push(new Uint8Array(local.buffer), name, data);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 0x0314, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true);
      cen.setUint16(12, dosTime, true); cen.setUint16(14, dosDate, true); cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
      cen.setUint16(28, name.length, true); cen.setUint16(30, 0, true); cen.setUint16(32, 0, true); cen.setUint16(34, 0, true); cen.setUint16(36, 0, true);
      cen.setUint32(38, ((/\.sh$/.test(f.name) ? 0o100755 : 0o100644) * 65536) >>> 0, true); cen.setUint32(42, offset, true);
      central.push(new Uint8Array(cen.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const cenSize = central.reduce((a, b) => a + b.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
    const all = [...parts, ...central, new Uint8Array(end.buffer)];
    const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
    let pos = 0; for (const b of all) { out.set(b, pos); pos += b.length; }
    return out;
  }

  return { fnv32, checkCode, hash64, suiteVersion, create, parseResult, verifyResult, zip, crc32, splitImports, stripPublicTopLevel, stripTraceLines, indent, HELPERS };
});
