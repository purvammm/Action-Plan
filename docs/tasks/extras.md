# Task: the extra problem bank and the glossary

You are one of several authors working in parallel on the "DSA Mastery in Java" course in `/projects/sandbox/Action-Plan` (branch `dsa-mastery-java-course`; do not commit, switch branches or push). Read `docs/AUTHORING.md` §1 (style), §6 and §7 first, and skim `src/content/outline.js` (modules, lessons and the pattern ids).

## 1. The extra bank: `src/content/extras.js`

At least **270** extra problems (beyond the core bank) for deeper practice, ladders in lessons, mixed sets in maintenance mode and the learner's weakest patterns. Each entry:

```js
{ id: "P0974", source: "LeetCode 974", site: "leetcode", num: 974, title: "Subarray Sums Divisible by K",
  url: "https://leetcode.com/problems/subarray-sums-divisible-by-k/", difficulty: "Medium", tier: 1,
  patterns: ["prefix-sums", "hashing"], module: "m05",
  hint1: "A direction that does not give the idea away.",
  hint2: "The key idea or invariant, enough to start coding." }
```

- **Must include** the problems the brief names that are not core: 26, 80, 88, 189, 41, 1, 229, 442, 977, 125, 680, 643, 567, 992, 525, 304, 974, 523, 1248, 164, 4, 719, 35, 153, 162, 2187, 1482, 378, 69, 220, 43, 14, 443, 647, 71, 316, 25, 61, 876, 148, 143, 234, 160, 2, 707, 82, 622, 641, 150, 224, 1381, 496, 503, 85, 853, 901, 1438, 632, 1834 (core, skip), 502, 1642, 871, 215 (core, skip), 986, 452, 731, 352, 1851, 226, 100, 572, 144, 145, 103, 199, 662, 116, 112, 113, 110, 114, 968, 700, 701, 235, 108, 1382, 648, 720, 421, 77, 47, 40, 17, 93, 37, 698, 131, 52, 695, 542, 1091, 130, 886, 802, 990, 1202, 1462, 2115, 1557, 1514, 1976, 1368, 1334, 1489, 763, 406, 846, 1899, 330, 70, 213, 279, 152, 918, 121, 122, 123, 188, 714, 494 (core, skip), 474, 673, 354, 1048, 140, 62, 63, 120, 931, 221, 115, 97, 44, 1547, 877, 968, 1125, 233, 2407, 327, 699, 191, 338, 137, 260, 268, 371, 201, 29, 1979, 1922, 172, 1392, 459, 214, 1044, 382, 398, 384, 528, 470, 1146, 1352, 706 (core, skip), 705, 2025, 912 (core, skip), 315 (core, skip), 493, 1094 (core, skip). Skip every id that is already a core problem (the `home` lists in the outline; a core page exists in `src/content/problems/` or will exist). The validator rejects duplicates of core ids.
- **Also include** every id below that existing problem pages already reference in `related` lists, unless it is a core problem (core ids are in the outline's `home` lists; their pages are being written) or premium-only: P0016, P0018, P0020, P0024, P0025, P0026, P0043, P0056, P0061, P0063, P0064, P0065, P0071, P0080, P0082, P0083, P0084, P0086, P0088, P0098, P0110, P0111, P0120, P0125, P0133, P0136, P0144, P0145, P0148, P0152, P0153, P0155, P0160, P0173, P0189, P0198, P0200, P0202, P0224, P0226, P0227, P0229, P0230, P0234, P0237, P0268, P0304, P0315, P0316, P0373, P0378, P0380, P0383, P0407, P0442, P0460, P0516, P0525, P0543, P0557, P0567, P0643, P0647, P0680, P0705, P0713, P0739, P0744, P0746, P0862, P0876, P0880, P0904, P0905, P0974, P0977, P0992, P0994, P1004, P1081, P1143, P1248, P1423, P1512, P1695, P1721, P1922. Run `node tools/validate.mjs --problems-only` at the end: "related id … is neither a core problem nor in the extra bank" must only remain for core ids whose pages do not exist yet.
- Fill up to at least 270 with well-known free problems so that the share of extras roughly follows the brief: arrays, strings, hashing, two pointers, windows and prefix sums about 25%; trees, BSTs and tries 15%; graphs 13%; DP 17%; linked lists, stacks, queues and heaps 13%; binary search, intervals and greedy 10%; backtracking 5%; bits and maths 2%. Include about 15 CSES extras (`site: "cses"`, `id: "CSES<n>"`, `url: "https://cses.fi/problemset/task/<n>"`; for example 1646, 1662, 1652, 1690, 1143, 1158, 1635, 1636, 1637, 1639, 1674, 1675, 1679, 1680, 1681) and the AtCoder Educational DP Contest letters that are not core (`site: "atcoder"`, `id: "ATDP<letter>"`, `letter`, `url: "https://atcoder.jp/contests/dp/tasks/dp_<lowercase letter>"`). Core AtCoder letters are A, C, D, E and P.
- **Free only**: check `research/data/leetcode-catalogue.json` (`paid: false`), and use the exact title, slug (`url`) and difficulty from it. CSES and AtCoder titles must match `research/data/cses-catalogue.json` and `atcoder-dp-catalogue.json`.
- `module` is the module where the pattern is taught; `patterns` use ids from `outline.patterns`; `tier` is the tier of the main pattern (AUTHORING §7).
- Hints must be correct for that exact problem: hint1 a direction (a question or a reframing), hint2 the key idea or invariant. Write them yourself; never copy editorial text. Two sentences at most each.
- Group the array by module with a comment per module, so that the file is easy to review.

Validate with `node tools/validate.mjs --banks` (it checks titles, urls, difficulty, free status, patterns, modules and tiers) until it shows no errors and no warnings.

## 2. The glossary: `src/content/glossary.js`

At least **110** terms: `export default [{ term, def, module, see: ["other term"] }]`. Cover the method (invariant, loop invariant, separating test, stress test, brute-force oracle, time ladder, hint level, insight card, defect log, retrieval practice, spacing, interleaving, Parsons problem), complexity (Big O, Θ, Ω, amortised cost, recurrence, master theorem, potential method), Java (autoboxing, Integer cache, two's complement, overflow, floorMod, record, sequenced collection, source launcher, StackOverflowError), every pattern and structure in the outline (prefix sum, difference array, sliding window, monotonic stack, monotonic deque, binary heap, heapify, quickselect, trie, union-find, path compression, union by rank, topological order, Kahn's algorithm, Dijkstra, relaxation, 0-1 BFS, Bellman–Ford, Floyd–Warshall, minimum spanning tree, cut property, Kruskal, Prim, strongly connected component, bridge, articulation point, Euler path, memoisation, tabulation, optimal substructure, overlapping subproblems, state, transition, knapsack, LIS, interval DP, bitmask DP, digit DP, Fenwick tree, segment tree, lazy propagation, sparse table, coordinate compression, rolling hash, KMP prefix function, Z-function, reservoir sampling, exchange argument, greedy stays ahead, and so on), and interview terms (OA, machine coding round, think-aloud, clarifying question, rubric). Definitions: one to three plain sentences, precise, British spelling, no circular definitions. `module` is where the term is taught (a module id); `see` links related terms that are also in the glossary.

Validate with `node tools/validate.mjs --banks`.

## Rules

- Own only `src/content/extras.js` and `src/content/glossary.js`. Do not edit anything else.

## Your final message

Counts (extras by family and by site, glossary terms), the validator result, anything that needs the lead's attention.
