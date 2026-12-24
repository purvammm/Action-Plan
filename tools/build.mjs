#!/usr/bin/env node
// build.mjs · validates the content and inlines everything into dsa-mastery-java-course.html.
//   node tools/build.mjs            full build: validation must pass
//   node tools/build.mjs --dev      skip validation (work in progress); still writes the file
//   node tools/build.mjs --out x.html
// Steps: load content and Java results → assemble COURSE → write labs/ starter files →
// inline CSS, data and scripts into src/template.html with a strict Content-Security-Policy.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { ROOT, P, HarnessCore, templates, listProblemIds, loadProblem, harnessData, readIf } from "./lib/problems.mjs";
import { loadModule } from "./lib/content.mjs";

const args = process.argv.slice(2);
const DEV = args.includes("--dev");
const OUT = (() => { const i = args.indexOf("--out"); return path.resolve(ROOT, i >= 0 ? args[i + 1] : "dsa-mastery-java-course.html"); })();
const t0 = Date.now();
const log = (...a) => console.log("build:", ...a);

if (!DEV) {
  const v = spawnSync(process.execPath, [path.join(ROOT, "tools/validate.mjs"), "--quiet"], { stdio: "inherit" });
  if (v.status !== 0) { console.error("build: validation failed (use --dev to build anyway)"); process.exit(1); }
}

const imp = async rel => {
  const f = path.join(ROOT, rel);
  if (!fs.existsSync(f)) return null;
  return import(pathToFileURL(f).href + "?t=" + fs.statSync(f).mtimeMs);
};
const def = async (rel, fallback) => { const m = await imp(rel); return m ? (m.default ?? fallback) : fallback; };

// ---------------------------------------------------------------- content
const outline = await imp("src/content/outline.js");
const taxonomy = await imp("src/content/taxonomy.js");
const widgetCat = await imp("src/content/widgets.js");
const files = {};                      // repository path → text, for every file a page shows
const addFile = rel => { const t = readIf(path.join(ROOT, rel)); if (t != null) files[rel] = t; return t != null; };

const modules = {};
for (const m of outline.modules) {
  const mod = await loadModule(m.id);
  if (!mod) continue;
  modules[m.id] = mod;
  for (const l of Object.values(mod.lessons)) {
    for (const t of (l.example && l.example.tabs) || []) if (t.file) addFile(t.file);
    if (l.template && l.template.file) addFile(l.template.file);
    for (const x of l.extraFiles || []) addFile(x.file);
  }
  for (const f of (mod.lab && mod.lab.files) || []) addFile(f);
}
// recorded outputs of worked examples
const exampleRuns = {};
const exDir = path.join(ROOT, "generated/examples");
if (fs.existsSync(exDir)) for (const f of fs.readdirSync(exDir)) Object.assign(exampleRuns, JSON.parse(fs.readFileSync(path.join(exDir, f), "utf8")).files);

const T = templates();
const H = HarnessCore.create(T);
const problems = {};
let javaVersion = "";
for (const id of listProblemIds()) {
  const pr = await loadProblem(id);
  const genText = readIf(path.join(P.generated, id + ".json"));
  const gen = genText ? JSON.parse(genText) : null;
  const page = Object.assign({}, pr.page);
  if (pr.tests && pr.reference && gen && !(gen.errors || []).length) {
    page.harness = harnessData(pr, gen);
    page.code = HarnessCore.stripTraceLines(pr.reference).replace(/\s+$/, "") + "\n";
    page.brute = pr.brute || null;
    javaVersion = gen.java || javaVersion;
    page.run = { java: gen.java, ranAt: gen.ranAt, total: gen.total, testMs: gen.testMs, perfMs: gen.perfMs, trace: gen.trace || null, stressPass: !!gen.stressPass, bruteAgrees: !!gen.bruteAgrees, powershell: !!gen.powershell };
    const runWrong = Object.fromEntries((gen.wrong || []).map(w => [w.id, w]));
    page.wrong = (page.wrong || []).map(w => {
      const r = runWrong[w.id] || {};
      const code = readIf(path.join(pr.solDir, "wrong-" + w.id + ".java"));
      // A version made by one text edit is stored as the edit and rebuilt in the browser
      // (src/app/boot.js), provided the edit reproduces exactly the code that was run.
      const ran = code ? code.replace(/^\/\/ Wrong version[^\n]*\n/, "") : w.code;
      const asEdit = w.find != null && !w.code && page.code.split(w.find).length === 2 && page.code.replace(w.find, () => w.replace).replace(/\s+$/, "") === String(ran || "").replace(/\s+$/, "");
      return Object.assign({}, w, asEdit ? { code: undefined } : { find: undefined, replace: undefined, code: ran }, { verified: !!r.verified, buggyOutput: r.buggyOutput, referenceOutput: r.referenceOutput, fullSuite: r.fullSuite, stressCaught: r.stressCaught });
    });
    page.ready = true;
  } else {
    page.ready = false;
    if (!DEV) { console.error(`build: problem ${id} has no successful Java run`); process.exit(1); }
  }
  problems[id] = page;
}

const extras = await def("src/content/extras.js", []);
const questions = [];
const qDir = path.join(ROOT, "src/content/questions");
if (fs.existsSync(qDir)) for (const f of fs.readdirSync(qDir).filter(f => f.endsWith(".js")).sort()) questions.push(...(await def("src/content/questions/" + f, [])));
const glossary = await def("src/content/glossary.js", []);
const drills = await def("src/content/drills.js", {});
for (const t of (drills && drills.tracing) || []) if (t && t.file) addFile(t.file);   // tracing drills show their program
const projects = await def("src/content/projects.js", []);
for (const p of Array.isArray(projects) ? projects : []) for (const f of (p && p.files) || []) addFile(f);   // starter files for the project zips
const interview = await def("src/content/interview.js", {});
const reference = await def("src/content/reference.js", {});
const method = await def("src/content/method.js", {});
const sources = await def("src/content/sources.js", []);
const assessments = await def("src/content/assessments.js", {});
const codebase = await def("src/content/codebase.js", null);
for (const f of (codebase && codebase.files) || []) addFile(f);
addFile("practice/widgets/complexity/timings.json");   // recorded Java timings for the complexity/growth visualiser

// ---------------------------------------------------------------- labs/ starter files
// Each module lab that names a problem gets that problem's harness files (with the stub).
for (const [mid, mod] of Object.entries(modules)) {
  const pid = mod.lab && mod.lab.problem;
  const p = pid && problems[pid];
  if (!p || !p.ready) continue;
  const dir = path.join(ROOT, "labs", mid, pid);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const out = [];
  if (p.harness.kind === "stdin") out.push(...H.judgePackage(p, p.harness.stub));
  else {
    out.push(H.methodHarness(p, p.harness.stub));
    const s = H.stressHarness(p, p.harness.stub); if (s) out.push(s);
  }
  for (const f of out) { const fp = path.join(dir, f.name); fs.mkdirSync(path.dirname(fp), { recursive: true }); fs.writeFileSync(fp, f.content); if (f.name.endsWith(".sh")) fs.chmodSync(fp, 0o755); }
}

const course = {
  meta: {
    title: "DSA Mastery in Java", storageKey: "dsa-mastery:v1", schemaVersion: 1, builtAt: new Date().toISOString(),
    factsDated: "2026-12-23", java: javaVersion, dev: DEV
  },
  outline: { phases: outline.phases, modules: outline.modules, patterns: outline.patterns, originals: outline.originals, paces: outline.paces, weeklyRotation: outline.weeklyRotation },
  taxonomy: Object.assign({}, taxonomy),
  widgets: widgetCat.widgets,
  modules, problems, extras, questions, glossary, drills, projects, interview, reference, method, sources, assessments, codebase,
  files, exampleRuns,
  templates: T
};

// ---------------------------------------------------------------- assemble the HTML
// Manifest entries are file names relative to the folder; "sub/*.js" expands to the sorted
// matching files in that subfolder (names starting with "_" sort first).
const readList = (dir, manifest) => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, dir, manifest), "utf8"));
  const out = [];
  for (const entry of m) {
    if (entry.includes("*")) {
      const sub = path.dirname(entry), pat = new RegExp("^" + path.basename(entry).replace(/[.]/g, "\\.").replace(/\*/g, ".*") + "$");
      const d = path.join(ROOT, dir, sub);
      if (!fs.existsSync(d)) continue;
      for (const f of fs.readdirSync(d).filter(f => pat.test(f)).sort()) out.push({ name: path.join(sub, f), text: fs.readFileSync(path.join(d, f), "utf8") });
    } else out.push({ name: entry, text: fs.readFileSync(path.join(ROOT, dir, entry), "utf8") });
  }
  return out;
};
const tplFile = path.join(ROOT, "src/template.html");
if (!fs.existsSync(tplFile)) { console.error("build: src/template.html is missing"); process.exit(1); }
let html = fs.readFileSync(tplFile, "utf8");
let css = fs.existsSync(path.join(ROOT, "src/styles/manifest.json")) ? readList("src/styles", "manifest.json").map(f => `/* ${f.name} */\n${f.text}`).join("\n") : "";
if (!args.includes("--no-minify")) {
  // Conservative CSS minification: comments, indentation and blank lines only (strings are untouched).
  css = css.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map(l => l.trim()).filter(Boolean).join("\n");
}
const scripts = fs.existsSync(path.join(ROOT, "src/app/manifest.json")) ? readList("src/app", "manifest.json") : [];

let json = JSON.stringify(course);
let dataTag;
const RAW_LIMIT = 2_500_000;
if (json.length > RAW_LIMIT) {
  const gz = zlib.gzipSync(Buffer.from(json, "utf8"), { level: 9 }).toString("base64");
  dataTag = `<script type="application/octet-stream" id="course-data" data-encoding="gzip-base64">${gz}</script>`;
  log(`data ${(json.length / 1e6).toFixed(2)} MB JSON → ${(gz.length / 1e6).toFixed(2)} MB gzip+base64`);
} else {
  json = json.replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  dataTag = `<script type="application/json" id="course-data">${json}</script>`;
}
let scriptText = scripts.map(s => `/* ${s.name} */\n${s.text}`).join("\n;\n");
if (!args.includes("--no-minify")) {
  // Minify for size (identifiers inside functions are shortened; top-level names are kept, so the
  // files can still share globals). --no-minify keeps the readable source for debugging.
  const { minify } = await import("terser");
  const r = await minify(scriptText, { ecma: 2020, compress: { passes: 1 }, mangle: true, format: { comments: false } });
  scriptText = r.code;
}
scriptText = scriptText.replace(/<\/script/gi, "<\\/script");
const scriptTag = `<script>${scriptText}</script>`;
const sha = crypto.createHash("sha256").update(scriptText, "utf8").digest("base64");
const online = (course.meta.onlineRuntime && course.meta.onlineRuntime.origin) || "";
const csp = [
  "default-src 'none'",
  `script-src 'sha256-${sha}'${online ? " " + online : ""}`,
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  `connect-src ${online || "'none'"}`,
  "media-src 'none'", "object-src 'none'", "frame-src 'none'", "worker-src 'none'",
  "base-uri 'none'", "form-action 'none'"
].join("; ");
html = html
  .replace("{{CSP}}", csp)
  .replace("{{STYLES}}", () => `<style>${css}</style>`)
  .replace("{{DATA}}", () => dataTag)
  .replace("{{SCRIPTS}}", () => scriptTag)
  .replace(/\{\{TITLE\}\}/g, course.meta.title);
fs.writeFileSync(OUT, html);
const size = fs.statSync(OUT).size;
fs.mkdirSync(path.join(ROOT, "generated"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "generated/build-info.json"), JSON.stringify({ builtAt: course.meta.builtAt, bytes: size, problems: Object.keys(problems).length, ready: Object.values(problems).filter(p => p.ready).length, modules: Object.keys(modules).length, lessons: Object.values(modules).reduce((a, m) => a + Object.keys(m.lessons).length, 0), extras: extras.length, questions: questions.length, glossary: glossary.length, dev: DEV }, null, 1));
log(`${path.relative(ROOT, OUT)} · ${(size / 1e6).toFixed(2)} MB · ${Object.keys(problems).length} problems · ${Object.keys(modules).length} modules · ${((Date.now() - t0) / 1000).toFixed(1)} s${DEV ? " · DEV build (not validated)" : ""}`);
if (size > 8e6) { console.error("build: the file is over 8 MB"); process.exit(1); }
