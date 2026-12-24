// compare-lists.mjs · compares four public interview lists with the course's problem bank and tiers.
// The list snapshots beside this file were taken on 24 December 2026 (see "source" in each JSON file):
//   blind75.json, neetcode150.json   NeetCode's own site data (github.com/neetcode-gh/leetcode)
//   top-interview-150.json           LeetCode's study plan, read through leetcode.com/graphql
//   grind169.json                    techinterviewhandbook.org/grind75 rendered with all 169 questions
// For each list it prints how many problems are core problem pages, how many are extra problems, the
// tiers they have in the course, and the free problems the course does not have at all.
// Run from the repository root:  node practice/banks/sources/lists/compare-lists.mjs
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../../..");
const load = async rel => (await import(pathToFileURL(path.join(ROOT, rel)).href)).default;

const slugOf = url => (String(url || "").match(/leetcode\.com\/problems\/([^/?#]+)/) || [])[1] || null;
const core = new Map();
for (const f of fs.readdirSync(path.join(ROOT, "src/content/problems")).filter(f => f.endsWith(".js"))) {
  const p = await load("src/content/problems/" + f);
  const s = slugOf(p.url);
  if (s) core.set(s, p);
}
const extras = new Map();
for (const x of await load("src/content/extras.js")) { const s = slugOf(x.url); if (s) extras.set(s, x); }
const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, "research/data/leetcode-catalogue.json"), "utf8"));
const bySlug = new Map(catalogue.questions.map(q => [q.slug, q]));

const lists = ["blind75", "neetcode150", "top-interview-150", "grind169"].map(f => JSON.parse(fs.readFileSync(path.join(HERE, f + ".json"), "utf8")));
for (const l of lists) {
  const tiers = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let inCore = 0, inExtras = 0;
  const missingFree = [], missingPaid = [];
  for (const { slug } of l.problems) {
    const hit = core.get(slug) || extras.get(slug);
    if (core.has(slug)) inCore++; else if (extras.has(slug)) inExtras++;
    if (hit) tiers[hit.tier] = (tiers[hit.tier] || 0) + 1;
    else {
      const q = bySlug.get(slug);
      (q && q.paid ? missingPaid : missingFree).push(q ? `${q.id} ${q.title}` : slug);
    }
  }
  const n = l.problems.length, covered = inCore + inExtras;
  console.log(`\n${l.list} (${n} problems, checked ${l.checked})`);
  console.log(`  core pages ${inCore}, extra problems ${inExtras}, not in the course ${n - covered}`);
  console.log(`  course tiers of the ${covered} covered: ` + Object.entries(tiers).map(([t, c]) => `T${t} ${c} (${Math.round(100 * c / covered)}%)`).join(", "));
  if (missingPaid.length) console.log(`  premium-only on LeetCode (${missingPaid.length}): ${missingPaid.join("; ")}`);
  if (missingFree.length) console.log(`  free but not in the course (${missingFree.length}): ${missingFree.join("; ")}`);
}
