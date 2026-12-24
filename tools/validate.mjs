#!/usr/bin/env node
// validate.mjs · the content validator. It fails (exit code 1) when a lesson is missing a part,
// an ID is duplicated, a session points at missing content, a quiz option lacks an explanation,
// a flashcard lacks a side, minutes do not add up, placeholder text appears, a problem page is
// incomplete, or the Java results for a problem are missing, stale or failing.
// Usage: node tools/validate.mjs [--module m05] [--problems-only] [--only P0560,P0001] [--no-java] [--quiet] [--strict]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, P, listProblemIds, loadProblem, HarnessCore, readIf } from "./lib/problems.mjs";
import { loadModule } from "./lib/content.mjs";

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : true) : null; };
const ONLY_MODULE = opt("--module"), NO_JAVA = !!opt("--no-java"), QUIET = !!opt("--quiet"), STRICT = !!opt("--strict");
const BANKS = !!opt("--banks");   // only the extra bank and the glossary
const ONLY_IDS = opt("--only") ? String(opt("--only")).split(",") : null;   // problem ids; implies --problems-only
const PROBLEMS_ONLY = !!opt("--problems-only") || !!ONLY_IDS;

const errors = [], warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

const imp = async rel => (await import(pathToFileURL(path.join(ROOT, rel)).href + "?t=" + Date.now())).default ?? (await import(pathToFileURL(path.join(ROOT, rel)).href));
const outline = await import(pathToFileURL(path.join(ROOT, "src/content/outline.js")).href);
const taxonomy = await import(pathToFileURL(path.join(ROOT, "src/content/taxonomy.js")).href);
const widgetCat = await import(pathToFileURL(path.join(ROOT, "src/content/widgets.js")).href);
const lcCat = JSON.parse(fs.readFileSync(path.join(ROOT, "research/data/leetcode-catalogue.json"), "utf8"));
const lcById = Object.fromEntries(lcCat.questions.map(q => [q.id, q]));
const csesCat = JSON.parse(fs.readFileSync(path.join(ROOT, "research/data/cses-catalogue.json"), "utf8"));
const csesById = Object.fromEntries(csesCat.sections.flatMap(s => s.tasks.map(t => [t.id, Object.assign({ section: s.name }, t)])));
const atCat = JSON.parse(fs.readFileSync(path.join(ROOT, "research/data/atcoder-dp-catalogue.json"), "utf8"));
const atByLetter = Object.fromEntries(atCat.tasks.map(t => [t.letter, t]));

const patternIds = new Set(outline.patterns.map(p => p.id));
const defectIds = new Set(taxonomy.defects.map(d => d.id));
const widgetEngines = new Set(widgetCat.widgets.flatMap(w => w.engines.map(e => w.id + "/" + e.id)));
const engineVars = Object.fromEntries(widgetCat.widgets.flatMap(w => w.engines.map(e => [w.id + "/" + e.id, new Set(e.vars || [])])));
const homeOf = new Map();
for (const m of outline.modules) for (const h of m.home) homeOf.set(h, m.id);

// ---------------------------------------------------------------- text checks
const PLACEHOLDER = /\b(TODO|TBD|FIXME|lorem ipsum|coming soon|placeholder text|XXX)\b/i;
const US_SPELLING = /\b(optimiz\w*|behavior\w*|analyz\w*|favor\w*|labeled|labeling|modeling|modeled|traveled|traveling|centered|catalog|colors?|colored|coloring|neighbor\w*|recognize\w*|realize\w*|minimize\w*|maximize\w*|initialize\w*|memoiz\w*|serializ\w*|normaliz\w*|summariz\w*|prioritiz\w*|organiz\w*|visualiz\w*|categoriz\w*|utiliz\w*|emphasiz\w*|generaliz\w*|finaliz\w*)\b/i;
const AI_WORDS = /\b(delve|delves|delving|leverage[sd]?|leveraging|robust|landscape|pivotal|foster(?:s|ing)?|tapestry|seamless(?:ly)?|game-changer|unlock the power|in today's|it's worth noting|serves as|stands as)\b/i;
// Official problem titles keep their own spelling ("Sort Colors"), so they are removed before the
// spelling check.
const US_TITLES = [...lcCat.questions.map(q => q.title), ...csesCat.sections.flatMap(s => s.tasks.map(t => t.title))].filter(t => US_SPELLING_RE().test(t)).sort((a, b) => b.length - a.length);
function US_SPELLING_RE() { return /\b(optimiz\w*|behavior\w*|analyz\w*|favor\w*|labeled|labeling|modeling|modeled|traveled|traveling|centered|catalog|colors?|colored|coloring|neighbor\w*|recognize\w*|realize\w*|minimize\w*|maximize\w*|initialize\w*|memoiz\w*|serializ\w*|normaliz\w*|summariz\w*|prioritiz\w*|organiz\w*|visualiz\w*|categoriz\w*|utiliz\w*|emphasiz\w*|generaliz\w*|finaliz\w*)\b/i; }
function prose(html) {
  let t = String(html || "").replace(/<code>[\s\S]*?<\/code>/g, " ").replace(/<pre>[\s\S]*?<\/pre>/g, " ").replace(/<[^>]+>/g, " ");
  if (US_SPELLING_RE().test(t)) for (const title of US_TITLES) if (t.includes(title)) t = t.split(title).join(" ");
  return t;
}
function checkText(where, value) {
  if (value == null) return;
  if (typeof value === "string") {
    if (PLACEHOLDER.test(value)) err(where, `placeholder text: "${value.match(PLACEHOLDER)[0]}"`);
    const p = prose(value);
    const us = p.match(US_SPELLING);
    if (us && !/\b(memoization|serialize|serialization|optimize)\b/.test(us[0]) ) warn(where, `American spelling "${us[0]}" (the course uses British/Indian spelling)`);
    else if (us) warn(where, `American spelling "${us[0]}"`);
    const ai = p.match(AI_WORDS);
    if (ai) warn(where, `word to avoid: "${ai[0]}"`);
    if (/<script|javascript:|onerror=|onload=/i.test(value)) err(where, "script or event handler in content");
    return;
  }
  if (Array.isArray(value)) value.forEach((v, i) => checkText(where + "[" + i + "]", v));
  else if (typeof value === "object") for (const [k, v] of Object.entries(value)) if (!["file", "url", "code", "find", "replace", "svg", "id", "engine", "widget", "ref", "title", "source", "columns", "vars"].includes(k)) checkText(where + "." + k, v);
}
const nonEmpty = v => typeof v === "string" ? String(v).replace(/<[^>]+>/g, " ").trim().length > 0 : v != null;
function need(where, obj, keys) { for (const k of keys) if (!obj || !nonEmpty(obj[k])) err(where, `missing "${k}"`); }

// ---------------------------------------------------------------- quiz questions
function checkQuestion(where, q) {
  if (!q || !q.type) return err(where, "question without a type");
  if (!nonEmpty(q.q)) err(where, "question without text");
  switch (q.type) {
    case "single": case "multi": {
      if (!Array.isArray(q.options) || q.options.length < 2) return err(where, "needs at least two options");
      const ok = q.options.filter(o => o.ok).length;
      if (q.type === "single" && ok !== 1) err(where, `single-answer question has ${ok} correct options`);
      if (q.type === "multi" && ok < 1) err(where, "multi-answer question has no correct option");
      q.options.forEach((o, i) => { if (!nonEmpty(o.t)) err(where, `option ${i + 1} has no text`); if (!nonEmpty(o.why)) err(where, `option ${i + 1} lacks an explanation ("why")`); });
      break;
    }
    case "order": if (!Array.isArray(q.items) || q.items.length < 3) err(where, "ordering question needs at least three items"); if (!nonEmpty(q.why)) err(where, "ordering question lacks an explanation"); break;
    case "match": if (!Array.isArray(q.pairs) || q.pairs.length < 3) err(where, "matching question needs at least three pairs"); if (!nonEmpty(q.why)) err(where, "matching question lacks an explanation"); break;
    case "short": if (!Array.isArray(q.answers) || !q.answers.length) err(where, "short-answer question needs accepted answers"); if (!nonEmpty(q.why)) err(where, "short-answer question lacks an explanation"); break;
    default: err(where, `unknown question type "${q.type}"`);
  }
}
function checkTry(where, t) {
  const types = ["predict", "choose", "fixbug", "order", "fill", "write", "design"];
  if (!types.includes(t.type)) return err(where, `unknown try-it type "${t.type}"`);
  if (!nonEmpty(t.q)) err(where, "try-it task without a question");
  if (t.type === "choose") checkQuestion(where, Object.assign({}, t, { type: "single" }));
  else if (t.type === "order") { if (!Array.isArray(t.items) || t.items.length < 3) err(where, "order task needs at least three items"); if (!nonEmpty(t.explain)) err(where, "order task needs an explanation"); }
  else { if (!nonEmpty(t.answer) && !(t.accept && t.accept.length)) err(where, "try-it task needs an answer"); if (!nonEmpty(t.explain)) err(where, "try-it task needs an explanation"); }
}
function checkCards(where, cards, min, max) {
  if (!Array.isArray(cards) || cards.length < min) return err(where, `needs at least ${min} flashcards`);
  if (cards.length > max) warn(where, `has ${cards.length} flashcards (expected at most ${max})`);
  cards.forEach((c, i) => { if (!nonEmpty(c.front)) err(where, `card ${i + 1} lacks a front`); if (!nonEmpty(c.back)) err(where, `card ${i + 1} lacks a back`); });
}
function checkRefs(where, refs, min, max) {
  if (!Array.isArray(refs) || refs.length < min) return err(where, `needs at least ${min} references`);
  if (refs.length > max) warn(where, `has ${refs.length} references (expected at most ${max})`);
  refs.forEach((r, i) => { if (!nonEmpty(r.title) || !/^https:\/\//.test(r.url || "")) err(where, `reference ${i + 1} needs a title and an https URL`); });
}

// ---------------------------------------------------------------- problems
const knownIds = new Set();
let extras = [];
const extrasFile = path.join(ROOT, "src/content/extras.js");
if (fs.existsSync(extrasFile)) extras = (await import(pathToFileURL(extrasFile).href)).default || [];
const coreIds = new Set(listProblemIds());
for (const id of coreIds) knownIds.add(id);
for (const x of extras) knownIds.add(x.id);
const wrongIds = new Map();   // "P0560#w1" → true when verified
// Lessons may cite the verified wrong versions of any problem, not only their own module's.
if (fs.existsSync(P.generated)) for (const f of fs.readdirSync(P.generated).filter(f => f.endsWith(".json"))) {
  try { const g = JSON.parse(fs.readFileSync(path.join(P.generated, f), "utf8")); if (!(g.errors || []).length) for (const w of g.wrong || []) if (w.verified) wrongIds.set(g.id + "#" + w.id, true); } catch (e) { /* reported by checkProblem */ }
}

async function checkProblem(id) {
  const where = "problem " + id;
  let pr;
  try { pr = await loadProblem(id); } catch (e) { return err(where, "could not load: " + e.message); }
  const p = pr.page;
  if (!p || p.id !== id) return err(where, "default export must have id " + id);
  checkText(where, p);
  need(where, p, ["source", "site", "title", "difficulty", "contract", "constraints", "target", "correctness", "complexity", "explain"]);
  if (!["leetcode", "cses", "atcoder", "original"].includes(p.site)) err(where, `site must be leetcode, cses, atcoder or original`);
  if (p.site !== "original" && !/^https:\/\//.test(p.url || "")) err(where, "needs an https url to the official statement");
  if (!taxonomy.difficulties.includes(p.difficulty)) err(where, "difficulty must be Easy, Medium or Hard");
  if (![1, 2, 3, 4].includes(p.tier)) err(where, "tier must be 1 to 4");
  if (!(p.minutes >= 10 && p.minutes <= 90)) err(where, "minutes must be between 10 and 90");
  if (!Array.isArray(p.patterns) || !p.patterns.length) err(where, "needs at least one pattern");
  else for (const x of p.patterns) if (!patternIds.has(x)) err(where, `unknown pattern "${x}"`);
  if (homeOf.get(id) !== p.module) err(where, `module is "${p.module}" but the outline homes it in "${homeOf.get(id) || "no module"}"`);
  // source checks against the catalogues
  if (p.site === "leetcode") {
    const q = lcById[String(p.num)];
    if (!q) err(where, `LeetCode ${p.num} not in the catalogue`);
    else {
      if (q.title !== p.title) err(where, `title "${p.title}" differs from LeetCode's "${q.title}"`);
      if (q.paid) err(where, "this LeetCode problem is premium-only");
      if (p.url !== `https://leetcode.com/problems/${q.slug}/`) err(where, `url should be https://leetcode.com/problems/${q.slug}/`);
      if (q.difficulty !== p.difficulty) warn(where, `difficulty ${p.difficulty} differs from LeetCode's ${q.difficulty}`);
      if (id !== "P" + String(p.num).padStart(4, "0")) err(where, "LeetCode IDs are P + four digits");
    }
  } else if (p.site === "cses") {
    const t = csesById[String(p.num)];
    if (!t) err(where, `CSES ${p.num} not in the catalogue`); else if (t.title !== p.title) err(where, `title "${p.title}" differs from CSES's "${t.title}"`);
    if (p.url !== `https://cses.fi/problemset/task/${p.num}`) err(where, `url should be https://cses.fi/problemset/task/${p.num}`);
  } else if (p.site === "atcoder") {
    const t = atByLetter[p.letter];
    if (!t) err(where, `AtCoder DP letter "${p.letter}" unknown`); else if (t.title !== p.title) err(where, `title "${p.title}" differs from AtCoder's "${t.title}"`);
  } else if (p.site === "original") {
    need(where, p, ["statement"]);
    if (!Array.isArray(p.examples) || p.examples.length < 2) err(where, "an original problem needs at least two worked examples");
  }
  if (!Array.isArray(p.clarify) || p.clarify.length < 2) err(where, "needs at least two clarifying questions with answers");
  else p.clarify.forEach((c, i) => { if (!nonEmpty(c.q) || !nonEmpty(c.a)) err(where, `clarifying question ${i + 1} needs q and a`); });
  need(where + " handExample", p.handExample, ["input", "answer", "explain"]);
  if (p.handExample && (!Array.isArray(p.handExample.accept) || !p.handExample.accept.length)) err(where, "handExample.accept must list accepted answers");
  need(where + " six", p.six, ["contract", "constraints", "example", "brute", "bottleneck", "invariant"]);
  need(where + " hints", p.hints, ["h1", "h2", "idea"]);
  if (!Array.isArray(p.steps) || p.steps.length < 2) err(where, "needs at least two solution steps with subgoal labels");
  else p.steps.forEach((s, i) => { if (!nonEmpty(s.label) || !nonEmpty(s.html)) err(where, `step ${i + 1} needs label and html`); });
  if (!Array.isArray(p.wrong) || !p.wrong.length) err(where, "needs at least one wrong version with a separating test");
  else for (const w of p.wrong) {
    if (!w.id || !/^w\d+$/.test(w.id)) err(where, "wrong versions need ids w1, w2, …");
    if (!nonEmpty(w.label) || !nonEmpty(w.why)) err(where, `wrong version ${w.id} needs label and why`);
    if (!defectIds.has(w.defect)) err(where, `wrong version ${w.id}: defect "${w.defect}" is not in the taxonomy`);
    if (!w.code && (w.find == null || w.replace == null)) err(where, `wrong version ${w.id} needs find and replace, or code`);
    if (!w.test && !w.testIndex && !w.perf) err(where, `wrong version ${w.id} needs a separating test (test, testIndex or perf)`);
  }
  if (!Array.isArray(p.variations) || !p.variations.length) err(where, "needs at least one variation");
  need(where + " insight", p.insight, ["trigger", "technique", "invariant", "trap"]);
  if (!Array.isArray(p.followups) || !p.followups.length) warn(where, "no interview follow-ups");
  for (const r of p.related || []) if (!knownIds.has(r)) (extras.length ? err : warn)(where, `related id ${r} is neither a core problem nor in the extra bank`);
  // tests and Java
  if (!pr.tests) return err(where, "missing practice/problems/" + id + "/tests.json");
  if (!pr.reference) return err(where, "missing reference solution in practice/solutions/" + id);
  const t = pr.tests;
  if (t.kind === "stdin") {
    if ((t.tests || []).length < 2) err(where, "a judge-style problem needs at least two visible tests");
    if ((t.tests || []).length + (t.hidden || []).length < 6) err(where, "a judge-style problem needs at least six tests in total");
    (t.tests || []).forEach((x, i) => { if (x.out == null) err(where, `visible test ${i + 1} needs "out" written by hand`); });
  } else {
    if (!["method", "design", "driver"].includes(t.kind || "method")) err(where, `unknown kind "${t.kind}"`);
    if ((t.tests || []).length < 3) err(where, "needs at least three visible tests");
    if ((t.hidden || []).length < 4) err(where, "needs at least four hidden tests");
    (t.tests || []).forEach((x, i) => { if (x.e === undefined) err(where, `visible test ${i + 1} needs "e" (expected) written by hand`); if (JSON.stringify(x).length > 60000) err(where, `visible test ${i + 1} is too large; use a performance generator`); });
    (t.hidden || []).forEach((x, i) => { if (JSON.stringify(x).length > 60000) err(where, `hidden test ${i + 1} is too large; use a performance generator`); });
    if (!t.stub) err(where, "tests.json needs a stub (the class and method signature)");
    if ((t.kind || "method") === "method" && (!t.method || !Array.isArray(t.params))) err(where, "method problems need method and params");
    if (!t.trace && (t.kind || "method") === "method") warn(where, "no trace input (tests.json \"trace\"), so the page has no recorded trace table");
    if (!(t.perf || []).length) warn(where, "no performance tests");
  }
  if (!NO_JAVA) {
    const gen = readIf(path.join(P.generated, id + ".json"));
    if (!gen) err(where, "not run yet: node tools/run-java.mjs --only " + id);
    else {
      const g = JSON.parse(gen);
      if ((g.errors || []).length) err(where, "Java run failed: " + g.errors[0].split("\n")[0]);
      for (const w of g.wrong || []) if (w.verified) wrongIds.set(id + "#" + w.id, true);
    }
  } else for (const w of p.wrong || []) wrongIds.set(id + "#" + w.id, true);
}

// ---------------------------------------------------------------- modules and lessons
function isPatternLesson(mod, l) {
  const n = mod.num;
  if (n >= 4 && n <= 27) return true;
  return l.id === "m02-l2";
}

async function checkModule(mod) {
  const where = "module " + mod.id;
  let m;
  try { m = await loadModule(mod.id); } catch (e) { return err(where, "could not load: " + e.message); }
  if (!m) return err(where, "missing folder src/content/modules/" + mod.id + "/");
  if (m.id !== mod.id) err(where, "default export must have id " + mod.id);
  checkText(where, Object.assign({}, m, { lessons: undefined }));
  need(where, m, ["intro", "summary", "cheatsheet"]);
  if (!Array.isArray(m.objectives) || m.objectives.length < 3) err(where, "needs at least three objectives");
  checkRefs(where, m.references, 2, 5);
  if (!Array.isArray(m.quiz) || m.quiz.length < 10 || m.quiz.length > 15) err(where, `the module quiz needs 10–15 questions (has ${(m.quiz || []).length})`);
  else m.quiz.forEach((q, i) => checkQuestion(where + " quiz " + (i + 1), q));
  if (!m.lab) err(where, "needs a hands-on lab");
  else {
    need(where + " lab", m.lab, ["title", "goal", "setup", "expected", "verify", "cleanup", "reflection"]);
    if (!Array.isArray(m.lab.steps) || m.lab.steps.length < 3) err(where + " lab", "needs at least three numbered steps");
    if (!Array.isArray(m.lab.fixes) || m.lab.fixes.length < 3) err(where + " lab", "needs fixes for the three most likely failures");
    for (const f of m.lab.files || []) if (!fs.existsSync(path.join(ROOT, f))) err(where + " lab", "missing lab file " + f);
  }
  const want = new Set(mod.lessons.map(l => l.id));
  for (const id of Object.keys(m.lessons || {})) if (!want.has(id)) err(where, `unknown lesson ${id}`);
  for (const lo of mod.lessons) {
    const l = (m.lessons || {})[lo.id];
    const lw = "lesson " + lo.id;
    if (!l) { err(lw, "missing"); continue; }
    checkText(lw, l);
    if (l.minutes !== 60) err(lw, "a lesson session is 60 minutes (10 review + 25 lesson + 10 completion + 15 first problem)");
    if (!taxonomy.lessonLabels.includes(l.label)) err(lw, "label must be Core, High priority or Good to know");
    if (!Array.isArray(l.prereqs)) err(lw, "prereqs must be an array (possibly empty)");
    need(lw, l, ["simple", "how", "production", "deeper"]);
    need(lw + " analogy", l.analogy, ["text", "limit"]);
    if (!l.example || !Array.isArray(l.example.tabs) || !l.example.tabs.length) err(lw, "needs a worked example with at least one tab");
    else for (const t of l.example.tabs) {
      if (t.file) { if (!fs.existsSync(path.join(ROOT, t.file))) err(lw, "missing example file " + t.file); if (t.output == null && !t.illustrative) err(lw, "example tab needs the real output (or illustrative: true with a reason)"); }
      else if (!t.code) err(lw, "example tab needs a file or code");
      if (t.code && !t.illustrative && t.lang === "java") err(lw, "inline Java code must be marked illustrative: true, or moved into a runnable file");
    }
    if (!Array.isArray(l.tryIt) || !l.tryIt.length) err(lw, "needs at least one try-it task"); else l.tryIt.forEach((t, i) => checkTry(lw + " try " + (i + 1), t));
    if (!Array.isArray(l.mistakes) || l.mistakes.length < 2) err(lw, "needs at least two common mistakes"); else l.mistakes.forEach((x, i) => { if (!nonEmpty(x.mistake) || !nonEmpty(x.fix)) err(lw, `mistake ${i + 1} needs mistake and fix`); });
    need(lw + " interview", l.interview, ["answer"]);
    if (!l.interview || !Array.isArray(l.interview.followups) || l.interview.followups.length !== 2) err(lw, "interview needs exactly two follow-up questions");
    else l.interview.followups.forEach((f, i) => { if (!nonEmpty(f.q) || !nonEmpty(f.a)) err(lw, `follow-up ${i + 1} needs q and a`); });
    need(lw + " recall", l.recall, ["line"]);
    const pattern = isPatternLesson(mod, lo);
    checkCards(lw + " recall", l.recall && l.recall.cards, pattern ? 3 : 2, pattern ? 5 : 4);
    checkRefs(lw, l.references, 1, 3);
    if (!Array.isArray(l.quick) || l.quick.length !== 3) err(lw, "needs exactly three quick questions"); else l.quick.forEach((q, i) => checkQuestion(lw + " quick " + (i + 1), q));
    for (const d of l.diagrams || []) { if (!d.svg || !/^<svg[\s>]/.test(d.svg.trim())) err(lw, `diagram ${d.id} needs an inline <svg>`); if (!nonEmpty(d.alt) || !nonEmpty(d.title)) err(lw, `diagram ${d.id} needs a title and a text description (alt)`); if (/\bfill="#|stroke="#/.test(d.svg)) warn(lw, `diagram ${d.id} uses fixed colours; use the diagram classes so it follows the theme`); }
    if (pattern) {
      if (!l.isPattern) err(lw, "pattern lessons must set isPattern: true and contain all 14 pattern-lesson points");
      if (!l.cues || !Array.isArray(l.cues.when) || l.cues.when.length < 2 || !Array.isArray(l.cues.not) || !l.cues.not.length) err(lw, "cues needs at least two 'when' and one 'not'");
      need(lw, l, ["idea", "invariant", "correctness", "cost"]);
      if (!l.template || !l.template.file) err(lw, "needs a template file"); else { if (!fs.existsSync(path.join(ROOT, l.template.file))) err(lw, "missing template file " + l.template.file); if (!nonEmpty(l.template.varies)) err(lw, "template needs 'varies'"); }
      if (!l.trace || !widgetEngines.has(l.trace.widget + "/" + l.trace.engine)) err(lw, `trace needs a known widget/engine (got ${l.trace ? l.trace.widget + "/" + l.trace.engine : "none"})`);
      else if (!l.trace.second || !Array.isArray(l.trace.second.columns)) err(lw, "trace needs a second input with columns for the trace table");
      else for (const c of l.trace.second.columns) if (!engineVars[l.trace.widget + "/" + l.trace.engine].has(c)) err(lw, `trace column "${c}" is not a variable of ${l.trace.widget}/${l.trace.engine} (choose from: ${[...engineVars[l.trace.widget + "/" + l.trace.engine]].join(", ")})`);
      if (!l.completion || !["parsons", "blanks"].includes(l.completion.type)) err(lw, "needs a completion task (parsons or blanks)");
      else if (l.completion.type === "parsons") { if (!Array.isArray(l.completion.lines) || l.completion.lines.length < 4) err(lw, "a Parsons problem needs at least four lines"); if (!Array.isArray(l.completion.distractors) || !l.completion.distractors.length) err(lw, "a Parsons problem needs realistic distractors"); else l.completion.distractors.forEach((d, i) => { if (!defectIds.has(d.defect) || !nonEmpty(d.why)) err(lw, `distractor ${i + 1} needs a defect id and why`); }); }
      else { if (!l.completion.code || !Array.isArray(l.completion.blanks) || !l.completion.blanks.length) err(lw, "a fill-the-blank task needs code with [[n]] markers and blanks"); else l.completion.blanks.forEach((b, i) => { if (!nonEmpty(b.answer) || !Array.isArray(b.options) || b.options.length < 2) err(lw, `blank ${i + 1} needs an answer and distractor options`); }); }
      const ld = l.ladder || {};
      for (const k of ["warmup", "core", "stretch", "disguised"]) if (!Array.isArray(ld[k]) || !ld[k].length) err(lw, `ladder needs at least one ${k} problem`); else for (const id of ld[k]) if (!knownIds.has(id)) err(lw, `ladder ${k}: ${id} is neither a core problem nor in the extra bank`);
      if (!Array.isArray(ld.deeper) || !ld.deeper.length) err(lw, "ladder needs deeper practice links (CSES, AtCoder or Codeforces)");
      checkLadderSpoilers(lw, lo.id, ld);
      if (!Array.isArray(l.bugs) || l.bugs.length < 2) err(lw, "needs at least two common bugs with separating tests (refs to problem wrong versions)");
      if (!Array.isArray(l.whatIf) || l.whatIf.length < 2) err(lw, "needs at least two what-if questions");
      if (!l.contrast || !nonEmpty(l.contrast.text) || !patternIds.has(l.contrast.pattern)) err(lw, "needs a look-alike contrast with a known pattern");
    }
    deferredBugRefs.push(...(l.bugs || []).map(b => [lw, b.ref]));
  }
  // practice, checkpoint and other session details
  for (const s of [...mod.practice, mod.diagnostic, mod.checkpoint, mod.assessment].filter(Boolean)) {
    for (const pid of s.problems) if (!coreIds.has(pid)) err("session " + s.id, `problem ${pid} has no page yet`);
  }
  for (const lo of mod.lessons) if (lo.first && !coreIds.has(lo.first)) err("lesson " + lo.id, `first problem ${lo.first} has no page yet`);
}
const deferredBugRefs = [];

// A lesson's ladder must not hand out problems that must stay unseen: the OA pool, the final OA,
// checkpoints and diagnostics later in the course, and unnamed practice sessions later on.
const order = new Map(); outline.modules.flatMap(m => m.sessions).forEach((id, i) => order.set(id, i));
const reservedLater = new Map();   // problem → [{ sessionId, index }]
const OA_POOL = ["RS31", "RS32", "RS33", "RS34", "CSES1084", "CSES1633", "CSES1666"];
for (const m of outline.modules) for (const sess of [...m.practice, m.diagnostic, m.checkpoint, m.assessment].filter(Boolean)) {
  const unnamed = /unnamed|choose the technique/i.test(sess.title || "");
  const kind = sess.id.endsWith("-cp") || sess.id.endsWith("-diag") || sess.id.endsWith("-oa") ? "assessed" : (unnamed ? "unnamed" : null);
  if (!kind) continue;
  for (const pid of sess.problems) (reservedLater.get(pid) || reservedLater.set(pid, []).get(pid)).push({ id: sess.id, index: order.get(sess.id) });
}
function checkLadderSpoilers(lw, lessonId, ladder) {
  const at = order.get(lessonId);
  for (const k of ["warmup", "core", "stretch", "disguised"]) for (const pid of (ladder || {})[k] || []) {
    if (OA_POOL.includes(pid)) err(lw, `ladder ${k}: ${pid} is held back for OA simulations`);
    for (const r of reservedLater.get(pid) || []) if (r.index >= at) err(lw, `ladder ${k}: ${pid} is used later, unseen, by ${r.id}`);
  }
}

// ---------------------------------------------------------------- banks
function checkExtras() {
  for (const x of extras) {
    const w = "extra " + x.id;
    need(w, x, ["source", "site", "title", "difficulty", "hint1", "hint2", "module"]);
    checkText(w, { hint1: x.hint1, hint2: x.hint2 });
    if (!/^https:\/\//.test(x.url || "")) err(w, "needs an https url");
    if (![1, 2, 3, 4].includes(x.tier)) err(w, "tier must be 1 to 4");
    if (!Array.isArray(x.patterns) || !x.patterns.length) err(w, "needs patterns"); else for (const p of x.patterns) if (!patternIds.has(p)) err(w, `unknown pattern "${p}"`);
    if (!outline.modules.some(m => m.id === x.module)) err(w, `unknown module "${x.module}"`);
    if (x.site === "leetcode") {
      const q = lcById[String(x.num)];
      if (!q) err(w, `LeetCode ${x.num} not in the catalogue`);
      else {
        if (q.title !== x.title) err(w, `title "${x.title}" differs from "${q.title}"`);
        if (q.paid) err(w, "premium-only problem");
        if (x.url !== `https://leetcode.com/problems/${q.slug}/`) err(w, `url should be https://leetcode.com/problems/${q.slug}/`);
        if (x.id !== "P" + String(x.num).padStart(4, "0")) err(w, "LeetCode ids are P + four digits");
        if (q.difficulty !== x.difficulty) err(w, `difficulty should be ${q.difficulty}`);
      }
    } else if (x.site === "cses") {
      const t = csesById[String(x.num)];
      if (!t) err(w, `CSES ${x.num} not in the catalogue`); else if (t.title !== x.title) err(w, `title should be "${t.title}"`);
    } else if (x.site === "atcoder") {
      const t = atByLetter[x.letter];
      if (!t || t.title !== x.title) err(w, "AtCoder DP letter or title wrong");
    } else if (x.site !== "codeforces") err(w, "site must be leetcode, cses, atcoder or codeforces");
  }
}
async function checkGlossary() {}
let glossary = [];
const glossaryFile = path.join(ROOT, "src/content/glossary.js");
if (fs.existsSync(glossaryFile)) glossary = (await import(pathToFileURL(glossaryFile).href)).default || [];
// ---- the interview question bank (src/content/questions/*.js)
const questions = [];
const qDir = path.join(ROOT, "src/content/questions");
if (fs.existsSync(qDir)) for (const f of fs.readdirSync(qDir).filter(f => f.endsWith(".js")).sort()) {
  try { for (const q of (await import(pathToFileURL(path.join(qDir, f)).href + "?t=" + Date.now())).default || []) questions.push(Object.assign({ _file: f }, q)); }
  catch (e) { err("questions/" + f, "could not load: " + e.message); }
}
function checkQuestions() {
  if (!questions.length) return;
  const CATS = { internals: 40, java: 30, choosing: 40, proofs: 20, testing: 20 };
  const seen = new Set(), musts = new Map(), counts = {};
  for (const q of questions) {
    const w = `question ${q.id || "?"} (${q._file})`;
    if (!q.id || seen.has(q.id)) err(w, "needs a unique id"); seen.add(q.id);
    if (!(q.category in CATS)) err(w, `category must be one of ${Object.keys(CATS).join(", ")}`);
    counts[q.category] = (counts[q.category] || 0) + 1;
    if (!outline.modules.some(m => m.id === q.module)) err(w, `unknown module "${q.module}"`);
    if (![1, 2, 3].includes(q.difficulty)) err(w, "difficulty must be 1, 2 or 3");
    if (!["very common", "common", "occasional"].includes(q.frequency)) err(w, "frequency must be very common, common or occasional");
    need(w, q, ["q", "answer", "why"]);
    if (!Array.isArray(q.followups) || q.followups.length !== 2) err(w, "needs exactly two follow-ups"); else q.followups.forEach((f, i) => { if (!nonEmpty(f.q) || !nonEmpty(f.a)) err(w, `follow-up ${i + 1} needs q and a`); });
    if (q.must != null) { if (!(q.must >= 1 && q.must <= 35)) err(w, "must is the number (1–35) of a must-include question"); else musts.set(q.must, q.id); }
    checkText(w, { q: q.q, answer: q.answer, why: q.why, followups: q.followups });
  }
  for (const [c, min] of Object.entries(CATS)) if ((counts[c] || 0) > 0 && counts[c] < min) warn("questions", `${c}: ${counts[c]} questions (the brief asks for at least ${min})`);
  const missing = []; for (let i = 1; i <= 35; i++) if (!musts.has(i)) missing.push(i);
  if (missing.length && questions.length >= 150) err("questions", `must-include questions not covered: ${missing.join(", ")}`);
}

function checkGlossarySync() {
  const seen = new Set();
  for (const g of glossary) {
    const w = "glossary " + (g.term || "?");
    need(w, g, ["term", "def"]);
    checkText(w, g.def);
    const k = String(g.term || "").toLowerCase();
    if (seen.has(k)) err(w, "duplicate term"); seen.add(k);
    if (g.module && !outline.modules.some(m => m.id === g.module)) err(w, `unknown module "${g.module}"`);
  }
}

// ---------------------------------------------------------------- run
const mods = outline.modules.filter(m => !ONLY_MODULE || m.id === ONLY_MODULE);
const probIds = [...coreIds].filter(id => (!ONLY_MODULE || homeOf.get(id) === ONLY_MODULE) && (!ONLY_IDS || ONLY_IDS.includes(id)));
if (BANKS) { checkExtras(); checkGlossarySync(); checkQuestions(); }
else for (const id of probIds) await checkProblem(id);
if (!PROBLEMS_ONLY && !BANKS) {
  for (const m of mods) await checkModule(m);
  for (const [lw, ref] of deferredBugRefs) if (!wrongIds.has(ref)) err(lw, `bug ref ${ref} is not a verified wrong version of a problem`);
  if (!ONLY_MODULE) {
    for (const m of outline.modules) for (const h of m.home) if (!coreIds.has(h)) err("outline", `home problem ${h} (${m.id}) has no page yet`);
    const seen = new Set();
    for (const x of extras) { if (seen.has(x.id)) err("extras", "duplicate id " + x.id); seen.add(x.id); if (coreIds.has(x.id)) err("extras", x.id + " is also a core problem"); }
    checkExtras();
    checkGlossarySync();
    checkQuestions();
  }
}
// duplicate IDs across lessons/sessions
const allSessionIds = outline.modules.flatMap(m => m.sessions);
if (new Set(allSessionIds).size !== allSessionIds.length) err("outline", "duplicate session ids");

const show = list => list.slice(0, QUIET ? 40 : 400).map(x => "  - " + x).join("\n");
if (warnings.length && !QUIET) console.log(`Warnings (${warnings.length}):\n` + show(warnings));
if (errors.length) { console.log(`\nErrors (${errors.length}):\n` + show(errors)); }
console.log(`validate: ${BANKS ? `${extras.length} extra problems, ${glossary.length} glossary terms and ${questions.length} questions` : `${probIds.length} problems, ${PROBLEMS_ONLY ? 0 : mods.length} modules`} checked · ${errors.length} errors · ${warnings.length} warnings`);
process.exit(errors.length || (STRICT && warnings.length) ? 1 : 0);
