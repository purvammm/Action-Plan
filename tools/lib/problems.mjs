// Loads problem data from the repository and turns it into the harness description that
// src/app/harness-core.js understands. Used by run-java.mjs, validate.mjs and build.mjs.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "..");
/** Loads a browser script that ends with a UMD wrapper (module.exports or a global). */
export function loadUmd(file) {
  const module = { exports: {} };
  new Function("module", "exports", "self", fs.readFileSync(file, "utf8"))(module, module.exports, {});
  return module.exports;
}
export const HarnessCore = loadUmd(path.join(ROOT, "src/app/harness-core.js"));

export const P = {
  content: path.join(ROOT, "src/content/problems"),
  problems: path.join(ROOT, "practice/problems"),
  solutions: path.join(ROOT, "practice/solutions"),
  harness: path.join(ROOT, "practice/harness"),
  generated: path.join(ROOT, "generated/java"),
  work: path.join(ROOT, ".work")
};

export function readIf(file) { return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null; }

export function templates() {
  const r = n => fs.readFileSync(path.join(P.harness, n), "utf8");
  return { core: r("HarnessCore.java.tpl"), method: r("MethodHarness.java.tpl"), stress: r("StressHarness.java.tpl"), checker: r("Checker.java.tpl"), sh: r("run-tests.sh.tpl"), ps1: r("run-tests.ps1.tpl") };
}

export function listProblemIds() {
  if (!fs.existsSync(P.content)) return [];
  return fs.readdirSync(P.content).filter(f => /^[A-Z][A-Z0-9_]*\.js$/.test(f)).map(f => f.replace(/\.js$/, "")).sort();
}

export async function loadPage(id) {
  const file = path.join(P.content, id + ".js");
  const url = pathToFileURL(file).href + "?t=" + fs.statSync(file).mtimeMs;
  const mod = await import(url);
  return mod.default;
}

/** Extracts the body of `class Name { ... }` so that its static methods can be inlined. */
export function classBody(src, name) {
  if (!src) return "";
  const m = new RegExp("class\\s+" + name + "\\b[^{]*\\{").exec(src);
  if (!m) throw new Error(`No class ${name} found`);
  const start = m.index + m[0].length;
  const end = src.lastIndexOf("}");
  return src.slice(start, end).replace(/^\n+|\s+$/g, "");
}

export async function loadProblem(id) {
  const page = await loadPage(id);
  const dir = path.join(P.problems, id), sol = path.join(P.solutions, id);
  const testsText = readIf(path.join(dir, "tests.json"));
  const tests = testsText ? JSON.parse(testsText) : null;
  const kind = tests ? tests.kind : null;
  const refFile = path.join(sol, kind === "stdin" ? "Main.java" : "Solution.java");
  return {
    id, page, tests, kind,
    reference: readIf(refFile), referenceFile: refFile,
    brute: readIf(path.join(dir, "Brute.java")),
    gen: readIf(path.join(dir, "Gen.java")),
    hooks: readIf(path.join(dir, "Hooks.java")),
    custom: readIf(path.join(dir, "Custom.java")),
    dir, solDir: sol
  };
}

/** Builds the harness description (as stored in the course data) from the source files and the
 *  results of the last Java run (perf hashes and filled-in expected values). */
export function harnessData(pr, gen) {
  const t = pr.tests;
  if (!t) return null;
  gen = gen || {};
  if (t.kind === "stdin") {
    const fillOut = (list, key) => (list || []).map((x, i) => ({ in: x.in, out: x.out != null ? x.out : ((gen.stdinOut || {})[key + i] ?? ""), n: x.n || "" }));
    const h = {
      kind: "stdin", compare: t.compare || "tokens",
      stdin: {
        tests: fillOut(t.tests, "v"), hidden: fillOut(t.hidden, "h"),
        perf: (t.perf || []).map((p, i) => ({ args: p.args, n: p.n || "", lim: p.lim, hash: (gen.perfHash || [])[i] || "" })),
        gen: pr.gen || "", custom: pr.custom ? classBody(pr.custom, "Custom") : "", compare: t.compare || "tokens", tol: t.tol, limitS: t.limitS || 3
      },
      stub: t.stub || "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws IOException {\n        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));\n        // read the input, solve, print the answer\n    }\n}\n"
    };
    h.suite = HarnessCore.suiteVersion(h);
    return h;
  }
  const fillE = (list, key) => (list || []).map((x, i) => {
    const o = Object.assign({}, x);
    if (o.e === undefined && gen.expected && gen.expected[key + i] !== undefined) o.e = gen.expected[key + i];
    return o;
  });
  const genBody = pr.gen ? classBody(pr.gen, "Gen") : "";
  const h = {
    kind: t.kind || "method", target: t.target || "Solution", method: t.method || "", params: t.params || [],
    compare: t.compare || "exact", tol: t.tol, returnArg: t.returnArg == null ? -1 : t.returnArg,
    limitMs: t.limitMs || 3000, helpers: t.helpers || [], helperCode: t.helperCode || "",
    hooks: [pr.hooks ? classBody(pr.hooks, "Hooks") : "", genBody].filter(Boolean).join("\n\n"),
    tests: fillE(t.tests, "v"), hidden: fillE(t.hidden, "h"),
    perf: (t.perf || []).map((p, i) => {
      const o = { n: p.n || "", lim: p.lim || 3000, gen: `return perfInput${i}(rnd);`, seed: i, eh: (gen.perfHash || [])[i] || "" };
      const out = (gen.perfOut || [])[i];
      if (out != null) o.e = JSON.parse(out);
      return o;
    }),
    stress: t.stress && pr.brute ? { gen: "return stressInput(rnd, t);", trials: t.stress.trials || 300, seed: t.stress.seed || 42, brute: pr.brute, bruteMethod: t.stress.method || t.method } : null,
    stub: t.stub || ""
  };
  h.suite = HarnessCore.suiteVersion(h);
  return h;
}
