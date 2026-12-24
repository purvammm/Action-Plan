// Lesson 17.2 · Duplicates and constraints: sorting plus the skip rule, targets, rules on the next choice.
const node = (x, y, w, label, cls = "c-box") =>
  `<rect class="${cls}" x="${x - w / 2}" y="${y - 15}" width="${w}" height="30" rx="7"/><text class="t" x="${x}" y="${y + 5}" text-anchor="middle">${label}</text>`;
const edge = (x1, y1, x2, y2, cls = "ln") => `<line class="${cls}" x1="${x1}" y1="${y1 + 15}" x2="${x2}" y2="${y2 - 15}"/>`;
const tag = (x, y, s) => `<text class="t-s" x="${x}" y="${y}" text-anchor="middle">${s}</text>`;

const dupSvg = `<svg viewBox="0 0 640 340" xmlns="http://www.w3.org/2000/svg">
${edge(320, 30, 150, 105)}${edge(320, 30, 380, 105)}${edge(320, 30, 545, 105, "ln-dash")}
${edge(150, 105, 85, 180)}${edge(150, 105, 215, 180, "ln-dash")}${edge(380, 105, 380, 180)}${edge(85, 180, 85, 255)}
${tag(222, 62, "i = 0")}${tag(396, 70, "i = 1")}${tag(470, 62, "i = 2")}
${tag(100, 140, "i = 1")}${tag(200, 140, "i = 2")}${tag(404, 145, "i = 2")}${tag(109, 222, "i = 2")}
${node(320, 30, 70, "[ ]")}
${node(150, 105, 70, "[1]")}${node(380, 105, 70, "[2]")}${node(545, 105, 70, "[2]", "c-mute")}
${node(85, 180, 84, "[1, 2]")}${node(215, 180, 84, "[1, 2]", "c-mute")}${node(380, 180, 84, "[2, 2]", "c-alt")}
${node(85, 255, 100, "[1, 2, 2]")}
${tag(545, 140, "skipped: i = 2 > start = 0")}${tag(545, 156, "and a[2] == a[1]")}
${tag(232, 215, "skipped: i = 2 > start = 1")}
${tag(470, 215, "kept: i = 2 == start")}${tag(470, 231, "(a[1] is the parent's choice)")}
${tag(320, 300, "Recorded: [ ], [1], [1, 2], [1, 2, 2], [2], [2, 2]: each distinct subset once.")}
${tag(320, 320, "Without the rule the two dashed nodes record [2] and [1, 2] a second time.")}
</svg>`;

export default {
  id: "m17-l2",
  minutes: 60,
  label: "Core",
  prereqs: ["m17-l1"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>When the input repeats a value, the plain template builds some answers twice, because the two copies sit in different places and the search treats them as different items. Sort first, so that equal values sit side by side, and among the options of one step try each distinct value only once. Constraints, such as a target sum or a rule about what may come next, decide which options a step has at all, so the search never builds an answer that breaks them.</p>`,
  analogy: {
    text: `<p>Making up a train from a siding that holds two identical sleeper coaches and one AC coach. Coupling "the left sleeper, then the right one" gives exactly the same train as "the right sleeper, then the left one", so a sensible yard master decides only how many sleepers go where, and always takes the nearest sleeper first.</p>`,
    limit: `<p>The yard master sees at a glance that two coaches are identical, wherever they stand, while the program compares a value only with its neighbour in the array, which is why the values must be sorted before the rule can work.</p>`
  },
  how: `<p><b>Where duplicates come from.</b> Run the subsets search of lesson 17.1 on [1, 2, 2] and it records [1, 2] twice and [2] twice (the trace below shows it). The two 2s sit at different indexes, so the tree treats them as different items, yet what a node can still build depends only on its path and the values still available. When two siblings add equal values, the later one has the same path and fewer values left, so every answer it builds, the earlier sibling builds too. Every duplicate answer comes from such a pair of siblings.</p>
<p><b>The skip rule.</b> Sort first, so that equal values are neighbours. Then, among the children of one call, try each distinct value once, at its first index:</p>
<pre><code>if (i &gt; start &amp;&amp; a[i] == a[i - 1]) continue;   // a sibling with the same value: only repeats</code></pre>
<p>The first iteration of a call, where <code>i == start</code>, is never skipped, even when <code>a[start]</code> equals <code>a[start - 1]</code>. That earlier copy is not a sibling: it is the parent's own choice, already in the path, and taking the next copy is how [2, 2] gets built (diagram). Writing <code>i &gt; 0</code> instead skips it and loses every answer that uses a value twice. The separating test is [2, 2]: the right answer is [], [2] and [2, 2], and the <code>i &gt; 0</code> version returns only [] and [2] (bug P0090#w1 below).</p>
<p><b>Why it must be sorted.</b> The rule compares a value only with its left neighbour. In [2, 1, 2] the two 2s are not neighbours, nothing is skipped, and [1, 2] appears twice, once as [2, 1] (bug P0090#w2). Sorting costs O(n log n), nothing next to the search; sort a copy with <code>nums.clone()</code> when the caller's array must not change.</p>
<p><b>Orderings with repeated values.</b> For permutations the siblings are the unused values. Sort, and skip i when <code>i &gt; 0 &amp;&amp; a[i] == a[i - 1] &amp;&amp; !used[i - 1]</code>: a copy may be placed only after the copy before it. The copies of each value then enter every path in index order, so each distinct ordering is built exactly once. Five departing trains, three Express and two Local, have 120 orderings but only 10 distinct ones; the worked example builds the 10 in 34 calls instead of 326.</p>
<p><b>Targets: combination sums.</b> Pass the amount still needed, <code>remaining</code>, and record when it reaches 0. With sorted candidates, <code>if (a[i] &gt; remaining) break;</code> ends the loop, because every later candidate is larger as well. The recursive call decides whether an item may be used again: <code>i</code> keeps it available (Combination Sum, 39), <code>i + 1</code> uses each item once (Combination Sum II, 40, whose input repeats, so it also needs the skip rule). Combination Sum III (216) fixes the number of items as well.</p>
<p><b>Rules on the next choice.</b> A constraint can decide which choices exist at a node, so invalid prefixes are never built. Letter combinations (17): depth d picks one letter of digit d, so the leaves are the product of the letter counts, at most 4ⁿ. Well-formed brackets (22): with counters <code>open</code> and <code>close</code>, "(" is allowed while <code>open &lt; n</code> and ")" while <code>close &lt; open</code>, so every prefix stays valid, and the leaves are the Catalan number C(n), 5 for n = 3 and 1 430 for n = 8. Restoring IP addresses (93): each of four parts takes 1 to 3 digits, is at most 255 and has no leading zero unless it is 0; prune when the digits left cannot fill the parts left, more than 3 or fewer than 1 per part.</p>
<p><b>Where to test a constraint.</b> Test it when choosing, before the recursive call, not at the leaf: a rule checked only at the leaves still builds every invalid prefix and everything below it. In the worked example the rule "no two Express trains in a row", checked at the choice, cuts the distinct-orders search from 34 calls to 14.</p>`,
  diagrams: [
    {
      id: "skip-rule-tree", title: "The subsets of [1, 2, 2]: where the skip rule cuts",
      alt: "The start-index subsets tree of the sorted array [1, 2, 2]. The root, the empty subset, has three children: [1] chosen at i = 0, [2] chosen at i = 1, and a second [2] chosen at i = 2, which is drawn dashed and labelled skipped, because i = 2 is greater than start = 0 and a[2] equals a[1]. Under [1] the child [1, 2] at i = 1 is kept and a second [1, 2] at i = 2 is dashed and skipped, because i = 2 is greater than start = 1. [1, 2] has the child [1, 2, 2]. Under [2] (start = 2) the child [2, 2] at i = 2 is kept, because i equals start: the earlier 2 is the parent's choice, not a sibling. The search records the empty subset, [1], [1, 2], [1, 2, 2], [2] and [2, 2], each distinct subset once; without the rule the two dashed nodes would record [2] and [1, 2] a second time.",
      svg: dupSvg
    }
  ],
  example: {
    title: "Departure orders when trains share a type",
    tabs: [
      { label: "DistinctOrders.java", file: "practice/examples/m17-l2/DistinctOrders.java",
        output: "Departure orders of [Express, Express, Local]\n  without the skip rule: 6 orders, 3 of them distinct\n    [Express, Express, Local] [Express, Local, Express] [Express, Express, Local] [Express, Local, Express] [Local, Express, Express] [Local, Express, Express]\n  with the skip rule: 3 orders\n    [Express, Express, Local] [Express, Local, Express] [Local, Express, Express]\nFive trains, three Express and two Local\n  no skip rule: 120 orders, 326 calls\n  skip rule: 10 orders, 34 calls\n  skip rule and no two Express in a row: 1 order, 14 calls: [Express, Local, Express, Local, Express]\n" }
    ],
    note: `<p>Run it with <code>java --source 21 DistinctOrders.java</code>. The array is sorted, so equal types are neighbours. Without the skip rule every ordering appears 3! · 2! = 12 times for five trains, and 120 / 12 = 10 distinct orders remain. The rule <code>i &gt; 0 &amp;&amp; equal to the previous &amp;&amp; !used[i - 1]</code> builds each distinct order once, and the constraint, tested before each recursive call, removes whole subtrees: 14 calls find the only order that never sends two Express trains in a row.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The subsets search with the skip rule runs on the sorted input <code>[1, 2, 2]</code>, but the rule is written <code>i &gt; 0 &amp;&amp; a[i] == a[i - 1]</code>. Which subsets of the right answer are missing? List them.</p>`,
      answer: "[1, 2, 2] and [2, 2]",
      accept: ["[1, 2, 2] and [2, 2]", "[1,2,2] and [2,2]", "[1, 2, 2], [2, 2]", "[2, 2] and [1, 2, 2]", "[2, 2], [1, 2, 2]", "122 and 22"],
      explain: `<p>The call with path [1, 2] starts at index 2 and the call with path [2] starts at index 2 too. In both, the first iteration is i = 2, where <code>a[2] == a[1]</code>; with <code>i &gt; 0</code> it is skipped, although the earlier 2 is the parent's choice and not a sibling. <code>SkipRule.java</code> prints <code>i &gt; start: [[], [1], [1, 2], [1, 2, 2], [2], [2, 2]]</code> and <code>i &gt; 0:     [[], [1], [1, 2], [2]]</code>.</p>` },
    { type: "choose", q: `<p>Combination Sum: distinct positive candidates, each may be used any number of times, list every combination that adds up to the target. After choosing <code>candidates[i]</code>, what should the recursive call receive as its new start?</p>`,
      options: [
        { t: "i, so the same candidate can be chosen again, but no earlier one", ok: true, why: "Reuse is allowed, so i stays available; earlier candidates stay excluded, so every combination is built in non-decreasing index order, once." },
        { t: "i + 1, as in the subsets search", ok: false, why: "Then each candidate is used at most once, and [2, 2, 3] for target 7 is never found (the P0039#w1 bug)." },
        { t: "0, so that every candidate is available again", ok: false, why: "Then [2, 3] and [3, 2] are both built: the same combination in two orders (the P0039#w2 bug)." }
      ] },
    { type: "fill", q: `<p>Complete the skip rule for orderings of a sorted array with repeated values, so that each distinct ordering is built once and duplicates are cut as high in the tree as possible.</p>`,
      code: "for (int i = 0; i < a.length; i++) {\n    if (used[i]) continue;\n    if (i > 0 && a[i] == a[i - 1] && ___) continue;\n    used[i] = true;\n    path.add(a[i]);\n    arrange(a, used, path, out);\n    path.remove(path.size() - 1);\n    used[i] = false;\n}",
      answer: "!used[i - 1]", accept: ["!used[i - 1]", "!used[i-1]", "used[i - 1] == false", "used[i-1] == false", "!used[i - 1])"],
      explain: `<p>A copy may go next only when the copy before it is already in the path, so the copies of each value enter in index order. <code>used[i - 1]</code> (without the !) is also correct, because it forces the opposite order, but it cuts duplicates only near the leaves: <code>TwoSkipRules.java</code> counts 34 against 99 calls for [1, 1, 1, 2, 2], and 7 against 210 for six equal values.</p>` }
  ],
  extraFiles: [
    { file: "practice/examples/m17-l2/SkipRule.java", run: true, output: "i > start: [[], [1], [1, 2], [1, 2, 2], [2], [2, 2]]\ni > 0:     [[], [1], [1, 2], [2]]\n" },
    { file: "practice/examples/m17-l2/TwoSkipRules.java", run: true, output: "[1, 1, 2]            !used[i - 1]    3 orders (3 distinct),   9 calls\n[1, 1, 2]            used[i - 1]     3 orders (3 distinct),  12 calls\n[1, 1, 1, 2, 2]      !used[i - 1]   10 orders (10 distinct),  34 calls\n[1, 1, 1, 2, 2]      used[i - 1]    10 orders (10 distinct),  99 calls\n[1, 1, 2, 2, 3, 3]   !used[i - 1]   90 orders (90 distinct), 271 calls\n[1, 1, 2, 2, 3, 3]   used[i - 1]    90 orders (90 distinct), 550 calls\n[1, 1, 1, 1, 1, 1]   !used[i - 1]    1 orders (1 distinct),   7 calls\n[1, 1, 1, 1, 1, 1]   used[i - 1]     1 orders (1 distinct), 210 calls\n" }
  ],
  mistakes: [
    { mistake: `<p>Writing the skip rule as <code>i &gt; 0</code> instead of <code>i &gt; start</code>.</p>`, fix: `<p>The previous element is a sibling only when <code>i &gt; start</code>; at <code>i == start</code> it is the parent's choice. With <code>i &gt; 0</code>, [2, 2] loses the subset [2, 2]. Keep [2, 2] as your separating test.</p>` },
    { mistake: `<p>Using the skip rule without sorting first.</p>`, fix: `<p>The rule compares neighbours, so copies that are not adjacent are never detected: [2, 1, 2] still gives [1, 2] twice. Sort a copy first, then search.</p>` },
    { mistake: `<p>Building every answer and removing duplicates with a <code>HashSet&lt;List&lt;Integer&gt;&gt;</code> afterwards.</p>`, fix: `<p>It works, but every duplicate is still built, and each insert hashes a whole list, O(k); the lists must also be sorted, or [1, 2] and [2, 1] are different keys. The skip rule never builds a duplicate, which is what interviewers look for.</p>` },
    { mistake: `<p>Breaking out of the loop on an overshoot when the candidates are not sorted.</p>`, fix: `<p><code>if (a[i] &gt; remaining) break;</code> is only correct if every later candidate is at least as large. Unsorted, it stops before smaller candidates further on: [8, 2] with target 4 then finds nothing (the P0039#w3 bug).</p>` },
    { mistake: `<p>Checking a validity rule only when the answer is complete.</p>`, fix: `<p>Test the rule when choosing, as with <code>close &lt; open</code> for brackets: a check at the leaves still builds every invalid prefix. The rule must also be the right one: <code>close &lt; n</code> admits ")" before any "(" (the P0022#w1 bug).</p>` }
  ],
  production: `<p>Generating distinct configurations without repeats is daily work in test engineering. Combinatorial and pairwise test generators, such as the open-source PICT, produce combinations of parameter values (browser, operating system, locale, payment method) under constraints like "UPI only with the Indian locale". Producing each distinct, valid combination once, instead of building all of them and deleting repeats afterwards, is the saving the skip rule makes, and it grows with the number of repeats. Constraint solvers call the same idea symmetry breaking: when two choices are interchangeable, such as two identical machines or two equal coaches, an ordering rule makes the solver explore only one of the equivalent branches. When production code needs the number of combinations rather than the list, for example how many ways a ticket machine can return change, it counts with dynamic programming instead (M22). For Rail Saathi, the distinct coach orders of a rake that has several identical sleeper coaches, or every valid platform code in a numbering scheme, are this lesson's searches.</p>`,
  deeper: `<p><b>Two rules for orderings.</b> Among equal values, <code>!used[i - 1]</code> forces the copies into index order and <code>used[i - 1]</code> forces them into reverse order. Both build each distinct ordering exactly once, but the first cuts a duplicate branch at its root while the second lets it grow until a later copy finds its predecessor in use. Measured with <code>TwoSkipRules.java</code>: 271 against 550 calls for [1, 1, 2, 2, 3, 3], and 7 against 210 for six equal values.</p>
<p><b>When you cannot sort.</b> Non-decreasing Subsequences (491) asks for subsequences, so the original order must stay. Keep a <code>HashSet&lt;Integer&gt;</code> of the values already tried in the current call and skip a value that is in it: the same "each distinct value once among siblings" rule, with O(1) expected per check and a new set per call.</p>
<p><b>Counting by multiplicity.</b> With many copies, loop over distinct values and choose how many copies to take, 0 to c, instead of one element at a time. The tree then has one level per distinct value, and the number of distinct subsets is the product of (c + 1) over the distinct values, which is also the number of calls the skip-rule search makes.</p>
<p><b>How many answers to expect.</b> Distinct orderings of a multiset: n! divided by the factorial of each value's count (5! / (3! · 2!) = 10 for the trains). Well-formed bracket strings: the Catalan number C(n) = C(2n, n) / (n + 1), about 4ⁿ / (n^1.5·√π). Knowing the count lets you size the output and sanity-check a run.</p>`,
  interview: {
    answer: `<p>"The input can contain repeated values but the answer must list each combination once, so I'll sort a copy and backtrack with a skip rule. Each call chooses the next element from start onwards; if the value at i equals the one at i minus one and i is greater than start, I skip it, because a later sibling with the same value can only build combinations the earlier one already built. It has to be i greater than start, not i greater than zero: at i equal to start the equal value belongs to the parent's choice, and that is how a combination with two copies gets built; the input two, two separates the two versions. For a target sum I pass the remaining amount, record at zero, and break as soon as a candidate exceeds it, which is safe because the array is sorted; I recurse with i plus one if each element is used once, or i if reuse is allowed. The invariant is that among the children of a call each distinct value is tried once. The cost is proportional to the distinct partial answers the search builds, at most n times two to the n here, plus n log n for the sort, and the depth is at most n."</p>`,
    followups: [
      { q: "Why not generate everything and put the answers in a HashSet?", a: "It's correct if each answer is sorted before it goes in, but every duplicate is still generated, and with many repeated values that can be exponentially more work; each insert also hashes a whole list. The skip rule never builds a duplicate, so the work tracks the distinct answers." },
      { q: "How would you handle duplicates if you weren't allowed to sort, say for subsequences?", a: "I'd keep a small HashSet in each call of the values already tried at that position and skip any value that's in it. It gives the same rule, each distinct value once among siblings, and keeps the original order." }
    ]
  },
  recall: {
    line: "Sort, then skip a sibling equal to its left neighbour: if (i > start && a[i] == a[i − 1]) continue. Orderings: skip when a[i] == a[i − 1] && !used[i − 1]. Targets: pass remaining, break on a[i] > remaining, recurse with i (reuse) or i + 1 (once). Test rules when choosing.",
    cards: [
      { front: "Which cue points to sorting plus the skip rule?", back: "\"All distinct\" subsets, combinations or orderings, when the input may contain repeated values." },
      { front: "Write the skip rule for subsets and combinations. Why i > start and not i > 0?", back: "if (i > start && a[i] == a[i − 1]) continue; at i == start the equal value is the parent's choice, and taking it builds answers like [2, 2]. The input [2, 2] separates the two." },
      { front: "The skip rule for orderings of a sorted array with repeats?", back: "Skip i when used[i], or when i > 0 && a[i] == a[i − 1] && !used[i − 1]: the copies enter the path in index order." },
      { front: "Combination sums: what does the recursive call receive?", back: "i when an item may be reused (39), i + 1 when each is used once (40). With sorted input, break when a[i] > remaining." },
      { front: "Why is HashSet<List<Integer>> a poor way to remove duplicate answers?", back: "Every duplicate is still built, each insert hashes a whole list (O(k)), and unsorted lists such as [1, 2] and [2, 1] count as different keys." }
    ]
  },
  references: [
    { title: "USACO Guide: Complete Search with Recursion (permutations with repeated characters)", url: "https://usaco.guide/bronze/complete-rec" },
    { title: "CP-Algorithms: Catalan numbers (counting well-formed bracket strings)", url: "https://cp-algorithms.com/combinatorics/catalan-numbers.html" },
    { title: "Java SE 21 API: Arrays.sort(int[])", url: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Arrays.html#sort(int%5B%5D)" }
  ],
  quick: [
    { type: "single", q: "Sorted input [1, 1, 2], subsets search with the rule i > start && a[i] == a[i − 1]. Which iteration does the root call skip?",
      options: [
        { t: "i = 1, the second 1", ok: true, why: "At the root start = 0, so i = 1 > 0 and a[1] == a[0]: it would repeat the subtree of i = 0." },
        { t: "i = 0, the first 1", ok: false, why: "i = 0 equals start, and the first iteration is never skipped." },
        { t: "i = 2, the 2", ok: false, why: "a[2] = 2 differs from a[1] = 1, so it is a new value." },
        { t: "None", ok: false, why: "Without skipping i = 1 the subsets [1] and [1, 2] would be recorded twice." }
      ] },
    { type: "short", q: "Combination Sum allows each candidate to be reused. After choosing candidates[i], what does the recursive call receive as its new start? (Write the expression.)",
      answers: ["i"], why: "i keeps the same candidate available and excludes earlier ones, so every combination is built once, in non-decreasing order." },
    { type: "single", q: "Why must the array be sorted before the skip rule can work?",
      options: [
        { t: "The rule only compares a value with its left neighbour, so equal values must be adjacent", ok: true, why: "In [2, 1, 2] the two 2s are not neighbours, and the second is never recognised as a copy." },
        { t: "Sorting makes the answers come out in lexicographic order, which the contract requires", ok: false, why: "These problems accept any order of answers; the sort is there for the rule, not for the output." },
        { t: "Sorting makes the search faster by itself", ok: false, why: "Sorting changes nothing in a search without the rule; it is the skip rule, and with a target the break, that rely on the order." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "\"Return all distinct\" or \"without duplicate\" subsets, combinations or orderings, and the input may repeat values",
      "\"Combinations that sum to a target\", with or without reuse of an element",
      "Every answer must obey a rule that can be checked on a prefix: balanced brackets, valid address parts, no two of a kind in a row"
    ],
    not: [
      "Not when only the number of combinations is asked and the target is large: count with knapsack DP (M22)",
      "Not when the original order must stay (subsequences): you cannot sort; skip with a per-call HashSet of values tried",
      "Not when a rule can only be checked on the complete answer and n is large: the search cannot prune, so look for a different model"
    ]
  },
  idea: "Sort so that equal values are neighbours, try each distinct value once among the children of a node, and allow only the choices that keep the partial answer valid.",
  invariant: "// among the children of this call each distinct value is chosen once (skip i > start && a[i] == a[i - 1]); path is valid and remaining >= 0",
  correctness: `<p><b>The skip rule loses nothing and repeats nothing</b> (induction on the length of the suffix a[start..], array sorted). Claim: <code>pick(start, path)</code> records path + S exactly once for every distinct sub-multiset S of a[start..]. The empty S is the record at the top of the call. A non-empty S has a smallest value v. Only one child may add v: the first index i₀ ≥ start where v occurs, because later copies of v are skipped as siblings with the same value. Every other value of S is at least v and lies after i₀ (the other copies of v follow i₀ in sorted order, and larger values come later still), so S − v is a sub-multiset of a[i₀ + 1..], and by the hypothesis the child records path + v + (S − v) exactly once. Children that add different values put different smallest values into their answers, so no S is recorded under two children.</p>
<p><b>Orderings with repeats.</b> With the rule "a copy may be placed only after the copy before it", the copies of each value appear in every path in index order. A distinct ordering fixes which positions hold each value, and filling those positions with the copies in index order is the only assignment the rule allows, so each distinct ordering is built by exactly one route; and that route never breaks the rule, so none is lost.</p>
<p><b>Pruning is safe.</b> The rules used here are closed under prefixes: if a prefix has more ")" than "(", too large a part, two Express trains in a row, or a sum above the target, every extension does too. Skipping such a choice removes only subtrees that contain no answer. The break on <code>a[i] &gt; remaining</code> is safe because, sorted, every later candidate exceeds the remainder as well.</p>`,
  cost: `<p><b>Subsets with repeats.</b> The search makes exactly one call per distinct subset: the product of (c + 1) over the distinct values, where c is a value's count, at most 2ⁿ. Each call loops over at most n indexes and copies at most n values, so O(n·2ⁿ) at worst and much less with many repeats ([4, 4, 4] needs 4 calls). Sorting the copy is O(n log n); <code>Arrays.sort(int[])</code> is a dual-pivot quicksort.</p>
<p><b>Orderings with repeats.</b> The leaves are the distinct orderings, n! / (c₁!·c₂!·…), and every node is a distinct prefix that can be completed, so the calls are at most n times the leaves plus one; each loops over n indexes. Five trains: 10 leaves and 34 calls, against 120 leaves and 326 calls without the rule.</p>
<p><b>Targets and rules.</b> With the break and validity checks, every call is a valid prefix, so the work is proportional to the valid prefixes, not to all prefixes: well-formed brackets make at most (2n + 1)·C(n) calls, and Combination Sum makes 627 calls for candidates 2 to 31 and target 20 (measured on its problem page). <code>StringBuilder.append</code> and <code>deleteCharAt</code> at the end are O(1) amortised, and <code>toString</code> at a leaf is O(length).</p>
<p><b>Space.</b> The depth is at most n + 1 (or target / smallest candidate + 1 with reuse), and the path holds at most that many values: O(n) beyond the output. A <code>HashSet</code> of answers for deduplication would add the size of all answers, duplicates included, which the skip rule avoids.</p>`,
  template: {
    file: "practice/templates/m17-l2.java",
    varies: `<p>What varies between problems: <b>the tree</b> (start index for sets, <code>used</code> for orderings), <b>the skip rule</b> that goes with it (<code>i &gt; start</code> for sets, <code>!used[i - 1]</code> for orderings, a per-call <code>HashSet</code> when sorting is not allowed), <b>the target</b> (<code>remaining</code> with a break on overshoot, recursing with <code>i</code> for reuse or <code>i + 1</code> for once), and <b>the validity rule</b> tested before each choice (bracket counters, part length and value, no two of a kind in a row).</p>`
  },
  trace: {
    widget: "recursion", engine: "subsets",
    input: { nums: [1, 2, 2] },
    intro: `<p>This is the subsets search of lesson 17.1 with <b>no</b> skip rule, run on the sorted input [1, 2, 2]. Predict each step, and note every recorded subset that is already in the result. Then mark the calls that the rule <code>i &gt; start &amp;&amp; a[i] == a[i - 1]</code> would never make: you should find two, and each one records only subsets that are already in the result.</p>`,
    second: { input: { nums: [5, 5] }, columns: ["start", "i", "path", "result"],
      intro: `<p>Now fill the table for [5, 5] by hand: one row after every choose and every un-choose. Then find the row where the skip rule would cut, and check that the row at <code>i == start</code> is the one that builds [5, 5].</p>` }
  },
  completion: {
    type: "blanks",
    title: "Complete the search for every distinct subset",
    code: "static List<List<Integer>> distinctSubsets(int[] nums) {\n    int[] a = nums.clone();\n    [[1]];\n    List<List<Integer>> out = new ArrayList<>();\n    pick(a, 0, new ArrayList<>(), out);\n    return out;\n}\n\nstatic void pick(int[] a, int start, List<Integer> path, List<List<Integer>> out) {\n    out.add(new ArrayList<>(path));\n    for (int i = start; i < a.length; i++) {\n        if (i > [[2]] && a[i] == a[i - 1]) continue;\n        path.add(a[i]);\n        pick(a, [[3]], path, out);\n        path.remove(path.size() - 1);\n    }\n}",
    blanks: [
      { answer: "Arrays.sort(a)", options: ["Arrays.sort(a)", "Arrays.sort(nums)", "// the input order is fine"], why: "The rule compares neighbours, so the copy that is searched must be sorted. Sorting nums leaves a, the clone made before it, unsorted; not sorting at all is the P0090#w2 bug." },
      { answer: "start", options: ["start", "0", "i - 1"], why: "Only an equal sibling repeats a subtree. At i == start the equal value is the parent's choice, and skipping it loses [2, 2] (with 0: the P0090#w1 bug)." },
      { answer: "i + 1", options: ["i + 1", "i", "start + 1"], why: "Each element is used at most once and later calls choose only later elements. i would reuse a[i]; start + 1 would let a later call go back to earlier elements." }
    ]
  },
  ladder: {
    warmup: ["P0017"],
    core: ["P0090", "P0039", "P0040", "P0047"],
    stretch: ["P0491", "P0301"],
    disguised: ["P0093"],
    deeper: [
      { title: "CSES 1622 Creating Strings", url: "https://cses.fi/problemset/task/1622" }
    ]
  },
  bugs: [{ ref: "P0090#w1" }, { ref: "P0090#w2" }, { ref: "P0039#w1" }, { ref: "P0022#w1" }],
  whatIf: [
    { q: "What if the original order must be kept, as in non-decreasing subsequences?", a: "You cannot sort, so neighbours are no longer copies. Keep a HashSet of the values already tried in each call and skip a value found in it: each distinct value once among siblings, O(1) expected per check." },
    { q: "What if one value appears 10⁴ times?", a: "Choosing copies one at a time makes long chains of equal calls. Group by value and choose how many copies to take, 0 to c, so the tree has one level per distinct value." },
    { q: "What if the candidates of a combination sum can be zero or negative?", a: "The break on overshoot is no longer safe, because adding a negative value lowers the sum again, and with a zero and reuse allowed the search never ends. Bound the number of items or the depth, or count with a DP over reachable sums." },
    { q: "What if only the number of combinations is asked, with a target of 10⁴?", a: "Listing them is exponential, but counting is not: Coin Change II (518) counts combinations with a knapsack DP over the amounts in O(n · target)." }
  ],
  contrast: {
    pattern: "knapsack",
    text: `<p><b>List them or count them?</b> Combination Sum (39) and Coin Change II (518) describe the same combinations: multisets of values with a given total. The verb decides the technique. "Return all combinations" needs backtracking, because the answer is the list itself and can be exponentially long; the constraints keep it small (39 promises fewer than 150 answers). "Return the number of combinations" needs a knapsack DP over the amounts, O(n · target), because two different partial combinations with the same remaining amount have the same number of completions. Lesson 17.4 shows that step from search to counting.</p>`
  }
};
